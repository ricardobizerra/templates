import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { HEAVY_RUNNERS, type InitConfig, type ServiceSpec } from './catalog';

export interface OverlayManifest {
  files?: string;
  jsonMerge?: Record<string, Record<string, unknown>>;
  yamlMerge?: Record<string, { append?: string; slots?: Record<string, string> }>;
  slots?: Record<string, Record<string, string>>;
}

export function assertSafeRelativePath(relPath: string): string {
  if (!relPath || path.isAbsolute(relPath) || relPath.includes('\0')) {
    throw new Error(`Unsafe relative path: "${relPath}"`);
  }
  const normalized = path.posix.normalize(relPath.replace(/\\/g, '/'));
  if (normalized === '..' || normalized.startsWith('../') || normalized.includes('/../')) {
    throw new Error(`Path traversal rejected: "${relPath}"`);
  }
  return normalized;
}

export function resolveContainedPath(rootDir: string, relPath: string): string {
  const safeRel = assertSafeRelativePath(relPath);
  const resolvedRoot = path.resolve(rootDir);
  const resolvedTarget = path.resolve(resolvedRoot, safeRel);
  if (resolvedTarget !== resolvedRoot && !resolvedTarget.startsWith(resolvedRoot + path.sep)) {
    throw new Error(`Destination escape rejected: "${relPath}"`);
  }
  return resolvedTarget;
}

export function deepMergeJson(
  base: Record<string, unknown>,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...base };
  for (const [key, val] of Object.entries(patch)) {
    const existing = out[key];
    if (
      val &&
      typeof val === 'object' &&
      !Array.isArray(val) &&
      existing &&
      typeof existing === 'object' &&
      !Array.isArray(existing)
    ) {
      out[key] = deepMergeJson(existing as Record<string, unknown>, val as Record<string, unknown>);
    } else if (Array.isArray(val) && Array.isArray(existing)) {
      const merged = [...existing];
      for (const item of val) {
        if (!merged.includes(item)) merged.push(item);
      }
      out[key] = merged;
    } else {
      out[key] = val;
    }
  }
  return out;
}

export function replaceTemplateSlots(content: string, slots: Record<string, string>): string {
  let result = content;
  for (const [slotName, replacement] of Object.entries(slots)) {
    const markers = [
      `// @template-slot:${slotName}`,
      `# @template-slot:${slotName}`,
      `/* @template-slot:${slotName} */`,
    ];
    for (const marker of markers) {
      if (result.includes(marker)) {
        result = result.replaceAll(marker, replacement);
      }
    }
  }
  return result;
}

export function buildTokens(cfg: InitConfig): Record<string, string> {
  return {
    __APP_NAME__: cfg.name,
    __APP_SLUG__: cfg.slug,
    __GITHUB_OWNER__: cfg.owner,
    __CI_RUNNER_HEAVY__: HEAVY_RUNNERS[cfg.visibility],
    __VISIBILITY__: cfg.visibility,
    __COMPOSITION__: cfg.composition,
    __WEB_STACK__: cfg.web ?? 'none',
    __API_STACK__: cfg.api ?? 'none',
    'app-template': cfg.slug,
  };
}

function rewriteRelativeTarget(relPath: string, prefixRewrites?: Record<string, string>): string {
  if (!prefixRewrites) return relPath;
  const norm = relPath.replace(/\\/g, '/');
  for (const [from, to] of Object.entries(prefixRewrites)) {
    if (norm === from.replace(/\/$/, '')) return to.replace(/\/$/, '');
    if (norm.startsWith(from)) return to + norm.slice(from.length);
  }
  return relPath;
}

const TEXT_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.json',
  '.yml',
  '.yaml',
  '.md',
  '.sh',
  '.py',
  '.rb',
  '.erb',
  '.css',
  '.env',
  '.example',
  '.prisma',
  '.sql',
  '.tf',
  '.txt',
  '',
]);

function copyDirSafe(
  srcDir: string,
  destDir: string,
  rootDest: string,
  prefixRewrites?: Record<string, string>,
): void {
  if (!existsSync(srcDir)) return;
  for (const entry of readdirSync(srcDir)) {
    if (entry === 'overlay.json') continue;
    const srcPath = path.join(srcDir, entry);
    const st = lstatSync(srcPath);
    const rawRel = path.relative(rootDest, path.join(destDir, entry));
    const rewrittenRel = rewriteRelativeTarget(rawRel, prefixRewrites);
    const targetPath = resolveContainedPath(rootDest, rewrittenRel);
    if (st.isSymbolicLink()) {
      mkdirSync(path.dirname(targetPath), { recursive: true });
      if (existsSync(targetPath)) {
        unlinkSync(targetPath);
      } else {
        try {
          lstatSync(targetPath);
          unlinkSync(targetPath);
        } catch {
          // target does not exist
        }
      }
      symlinkSync(readlinkSync(srcPath), targetPath);
    } else if (st.isDirectory()) {
      mkdirSync(targetPath, { recursive: true });
      copyDirSafe(srcPath, path.join(destDir, entry), rootDest, prefixRewrites);
    } else {
      mkdirSync(path.dirname(targetPath), { recursive: true });
      cpSync(srcPath, targetPath);
    }
  }
}

export function applyOverlay(
  overlayDir: string,
  targetRoot: string,
  prefixRewrites?: Record<string, string>,
): void {
  if (!existsSync(overlayDir)) return;
  const manifestPath = path.join(overlayDir, 'overlay.json');
  if (!existsSync(manifestPath)) {
    copyDirSafe(overlayDir, targetRoot, targetRoot, prefixRewrites);
    return;
  }
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as OverlayManifest;

  if (manifest.files) {
    const srcFiles = resolveContainedPath(overlayDir, manifest.files);
    copyDirSafe(srcFiles, targetRoot, targetRoot, prefixRewrites);
  } else {
    copyDirSafe(overlayDir, targetRoot, targetRoot, prefixRewrites);
  }

  if (manifest.jsonMerge) {
    for (const [relTarget, patch] of Object.entries(manifest.jsonMerge)) {
      const targetFile = resolveContainedPath(targetRoot, rewriteRelativeTarget(relTarget, prefixRewrites));
      const existing = existsSync(targetFile)
        ? (JSON.parse(readFileSync(targetFile, 'utf8')) as Record<string, unknown>)
        : {};
      mkdirSync(path.dirname(targetFile), { recursive: true });
      writeFileSync(targetFile, JSON.stringify(deepMergeJson(existing, patch), null, 2) + '\n', 'utf8');
    }
  }

  if (manifest.yamlMerge) {
    for (const [relTarget, spec] of Object.entries(manifest.yamlMerge)) {
      const targetFile = resolveContainedPath(targetRoot, rewriteRelativeTarget(relTarget, prefixRewrites));
      let content = existsSync(targetFile) ? readFileSync(targetFile, 'utf8') : '';
      if (spec.slots) content = replaceTemplateSlots(content, spec.slots);
      if (spec.append) content = content.trimEnd() + '\n\n' + spec.append.trim() + '\n';
      mkdirSync(path.dirname(targetFile), { recursive: true });
      writeFileSync(targetFile, content, 'utf8');
    }
  }

  if (manifest.slots) {
    for (const [relTarget, slotMap] of Object.entries(manifest.slots)) {
      const targetFile = resolveContainedPath(targetRoot, rewriteRelativeTarget(relTarget, prefixRewrites));
      if (!existsSync(targetFile)) continue;
      const content = readFileSync(targetFile, 'utf8');
      writeFileSync(targetFile, replaceTemplateSlots(content, slotMap), 'utf8');
    }
  }
}

export function applyTokensAndStripSlots(
  dir: string,
  tokens: Record<string, string>,
  skipDirs = new Set<string>(),
): void {
  const entries = readdirSync(dir);
  for (const entry of entries) {
    if (skipDirs.has(entry) || entry === '.git' || entry === 'node_modules') continue;
    const full = path.join(dir, entry);
    const st = lstatSync(full);
    if (st.isSymbolicLink()) continue;
    if (st.isDirectory()) {
      applyTokensAndStripSlots(full, tokens, skipDirs);
      continue;
    }
    const ext = path.extname(entry);
    if (!TEXT_EXTENSIONS.has(ext) && !entry.startsWith('Dockerfile') && entry !== 'pre-commit' && entry !== 'Caddyfile') {
      continue;
    }
    const raw = readFileSync(full, 'utf8');
    let next = raw;
    for (const [token, value] of Object.entries(tokens)) {
      if (next.includes(token)) next = next.replaceAll(token, value);
    }
    // Strip any unfulfilled template slot comments cleanly
    next = next.replace(/^[ \t]*(?:\/\/|#|\/\*)\s*@template-slot:[a-z0-9-]+\s*(?:\*\/)?\r?\n?/gim, '');
    if (next !== raw) writeFileSync(full, next, 'utf8');
  }
}

export function generateInitDatabasesSql(services: ServiceSpec[]): string {
  return services.map((s) => `CREATE DATABASE "${s.dbName}";`).join('\n') + '\n';
}

export function generateDevCaddyfile(services: ServiceSpec[], hasWeb: boolean): string {
  const lines = [':8080 {'];
  for (const svc of services) {
    lines.push(`  handle_path /${svc.name}/* {`);
    lines.push(`    reverse_proxy ${svc.name}:${svc.port}`);
    lines.push('  }');
  }
  if (hasWeb) {
    lines.push('  handle {');
    lines.push('    reverse_proxy web:3000');
    lines.push('  }');
  }
  lines.push('}', '');
  return lines.join('\n');
}

export function generateComposeServiceSnippets(services: ServiceSpec[]): string {
  return services
    .map((s) =>
      [
        `  ${s.name}:`,
        `    build: ./services/${s.name}`,
        '    environment:',
        `      PORT: "${s.port}"`,
        `      DATABASE_URL: "postgresql://postgres:\${POSTGRES_PASSWORD:-postgres}@postgres:5432/${s.dbName}"`,
        `      REDIS_URL: "redis://redis:6379/${s.redisDb}"`,
        `      REDIS_KEY_PREFIX: "${s.name}:"`,
        '    ports:',
        `      - "${s.port}:${s.port}"`,
        '    depends_on:',
        '      - postgres',
        '      - redis',
      ].join('\n'),
    )
    .join('\n\n');
}

export function composeProject(templateRoot: string, cfg: InitConfig): void {
  const dest = path.resolve(cfg.targetDir);
  mkdirSync(dest, { recursive: true });

  // 1. Core Harness
  copyDirSafe(path.join(templateRoot, 'core/agents'), dest, dest);
  copyDirSafe(path.join(templateRoot, 'core/docs'), path.join(dest, 'docs'), dest);
  if (existsSync(path.join(dest, 'docs/GLOSSARY.md'))) {
    cpSync(path.join(dest, 'docs/GLOSSARY.md'), path.join(dest, 'GLOSSARY.md'));
  }
  copyDirSafe(path.join(templateRoot, 'core/git/rulesets'), path.join(dest, '.github/rulesets'), dest);
  for (const [src, dst] of [
    ['core/git/CODEOWNERS', '.github/CODEOWNERS'],
    ['core/git/dependabot.yml', '.github/dependabot.yml'],
    ['core/git/release.yml', '.github/release.yml'],
    ['core/git/pre-commit', '.githooks/pre-commit'],
  ]) {
    const srcP = path.join(templateRoot, src);
    if (existsSync(srcP)) {
      const dstP = resolveContainedPath(dest, dst);
      mkdirSync(path.dirname(dstP), { recursive: true });
      cpSync(srcP, dstP);
    }
  }
  copyDirSafe(path.join(templateRoot, 'core/workflows'), path.join(dest, '.github/workflows'), dest);
  copyDirSafe(path.join(templateRoot, 'core/scripts'), path.join(dest, 'scripts'), dest);

  // 2. Composition
  copyDirSafe(path.join(templateRoot, 'compositions', cfg.composition), dest, dest);

  // 3. Stacks + Overlays
  const webDest = cfg.composition === 'web-only' ? dest : path.join(dest, 'web');

  if (cfg.web === 'nextjs') {
    copyDirSafe(path.join(templateRoot, 'stacks/nextjs/base'), webDest, dest);
    applyOverlay(path.join(templateRoot, 'stacks/nextjs/overlays/ui', cfg.ui), dest);
    applyOverlay(path.join(templateRoot, 'stacks/nextjs/overlays/api-client', cfg.apiStyle), dest);
    applyOverlay(path.join(templateRoot, 'stacks/nextjs/overlays/auth', cfg.auth), dest);
  }

  if (cfg.composition === 'multi-service-monorepo') {
    const workspaces: string[] = cfg.web ? ['web'] : [];
    for (const svc of cfg.services) {
      const svcDest = path.join(dest, 'services', svc.name);
      const rewrites = { 'api/': `services/${svc.name}/` };
      if (svc.stack === 'nestjs') {
        copyDirSafe(path.join(templateRoot, 'stacks/nestjs/base'), svcDest, dest);
        applyOverlay(path.join(templateRoot, 'stacks/nestjs/overlays/orm', cfg.orm), dest, rewrites);
        applyOverlay(path.join(templateRoot, 'stacks/nestjs/overlays/api', cfg.apiStyle), dest, rewrites);
        applyOverlay(path.join(templateRoot, 'stacks/nestjs/overlays/auth', cfg.auth), dest, rewrites);
        workspaces.push(`services/${svc.name}`);
      } else if (svc.stack === 'rails') {
        copyDirSafe(path.join(templateRoot, 'stacks/rails/base'), svcDest, dest);
        applyOverlay(path.join(templateRoot, 'stacks/rails/overlays/mode', cfg.railsMode), dest, rewrites);
        applyOverlay(path.join(templateRoot, 'stacks/rails/overlays/auth', cfg.auth), dest, rewrites);
      }
      applyTokensAndStripSlots(svcDest, {
        __SERVICE_NAME__: svc.name,
        __SERVICE_PORT__: String(svc.port),
        __SERVICE_DB__: svc.dbName,
        __SERVICE_REDIS_DB__: String(svc.redisDb),
        'app-template-api': `${cfg.slug}-${svc.name}`,
      });
    }

    // Write Postgres multi-DB init script & Caddy dev reverse proxy
    const pgInitPath = resolveContainedPath(dest, 'docker/postgres/init-databases.sql');
    mkdirSync(path.dirname(pgInitPath), { recursive: true });
    writeFileSync(pgInitPath, generateInitDatabasesSql(cfg.services), 'utf8');

    const caddyPath = resolveContainedPath(dest, 'docker/caddy/Caddyfile');
    mkdirSync(path.dirname(caddyPath), { recursive: true });
    writeFileSync(caddyPath, generateDevCaddyfile(cfg.services, Boolean(cfg.web)), 'utf8');

    // Inject generated service blocks into docker-compose.yml slot
    const composePath = resolveContainedPath(dest, 'docker-compose.yml');
    if (existsSync(composePath)) {
      const updated = replaceTemplateSlots(readFileSync(composePath, 'utf8'), {
        'service-definitions': generateComposeServiceSnippets(cfg.services),
      });
      writeFileSync(composePath, updated, 'utf8');
    }

    // Update root package.json workspaces
    const pkgPath = resolveContainedPath(dest, 'package.json');
    if (existsSync(pkgPath)) {
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as Record<string, unknown>;
      pkg['workspaces'] = workspaces;
      writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
    }
  } else {
    const apiDest = cfg.composition === 'api-only' ? dest : path.join(dest, 'api');
    if (cfg.api === 'nestjs') {
      copyDirSafe(path.join(templateRoot, 'stacks/nestjs/base'), apiDest, dest);
      applyOverlay(path.join(templateRoot, 'stacks/nestjs/overlays/orm', cfg.orm), dest);
      applyOverlay(path.join(templateRoot, 'stacks/nestjs/overlays/api', cfg.apiStyle), dest);
      applyOverlay(path.join(templateRoot, 'stacks/nestjs/overlays/auth', cfg.auth), dest);
    } else if (cfg.api === 'rails') {
      copyDirSafe(path.join(templateRoot, 'stacks/rails/base'), apiDest, dest);
      applyOverlay(path.join(templateRoot, 'stacks/rails/overlays/mode', cfg.railsMode), dest);
      applyOverlay(path.join(templateRoot, 'stacks/rails/overlays/auth', cfg.auth), dest);
    }
  }

  // 4. Opt-in Modules
  for (const mod of cfg.modules) {
    applyOverlay(path.join(templateRoot, 'modules', mod), dest);
  }

  // 5. Token substitution & slot cleanup (skip template scaffolding dirs if in-place)
  const skip = cfg.inPlace
    ? new Set(['core', 'stacks', 'modules', 'compositions', 'cli', 'test'])
    : new Set<string>();
  applyTokensAndStripSlots(dest, buildTokens(cfg), skip);
}
