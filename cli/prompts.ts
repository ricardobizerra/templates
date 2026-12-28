import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import {
  CATALOG,
  OWNER_REGEX,
  SERVICE_NAME_REGEX,
  SLUG_REGEX,
  defaultRailsMode,
  parseServicesSpec,
  type ApiStackId,
  type ApiStyleId,
  type AuthOverlayId,
  type CompositionId,
  type InitConfig,
  type ModuleId,
  type OrmOverlayId,
  type RailsModeId,
  type ServiceSpec,
  type UiOverlayId,
  type VisibilityId,
  type WebStackId,
} from './catalog';

export interface ParsedArgs {
  command: string;
  targetDir?: string;
  yes: boolean;
  skipSkills: boolean;
  flags: Record<string, string>;
}

export function parseArgs(argv: string[]): ParsedArgs {
  const args = argv.slice(2);
  let command = args[0] && !args[0].startsWith('-') ? args.shift()! : 'init';
  let targetDir: string | undefined;
  if (args[0] && !args[0].startsWith('-')) {
    targetDir = args.shift();
  }
  const flags: Record<string, string> = {};
  let yes = false;
  let skipSkills = false;

  for (let i = 0; i < args.length; i++) {
    const token = args[i];
    if (token === '--yes' || token === '-y') {
      yes = true;
    } else if (token === '--offline' || token === '--skip-skills') {
      skipSkills = true;
    } else if (token.startsWith('--')) {
      const eq = token.indexOf('=');
      if (eq !== -1) {
        flags[token.slice(2, eq)] = token.slice(eq + 1);
      } else {
        const next = args[i + 1];
        if (next === undefined || next.startsWith('--')) {
          throw new Error(`Missing value for flag ${token}`);
        }
        flags[token.slice(2)] = next;
        i++;
      }
    }
  }

  return { command, targetDir, yes, skipSkills, flags };
}

function assertOneOf<T extends string>(label: string, value: string, allowed: readonly T[]): T {
  if (!allowed.includes(value as T)) {
    throw new Error(`Invalid ${label} "${value}". Allowed: ${allowed.join(', ')}`);
  }
  return value as T;
}

export function validateConfig(cfg: InitConfig): InitConfig {
  if (!SLUG_REGEX.test(cfg.slug)) {
    throw new Error(`Invalid --slug "${cfg.slug}". Must match ${SLUG_REGEX}`);
  }
  if (!OWNER_REGEX.test(cfg.owner)) {
    throw new Error(`Invalid --owner "${cfg.owner}". Must match ${OWNER_REGEX}`);
  }
  if (!cfg.name.trim()) {
    throw new Error('Project name must not be empty');
  }
  assertOneOf('composition', cfg.composition, CATALOG.compositions);
  assertOneOf('visibility', cfg.visibility, CATALOG.visibilities);
  assertOneOf('ui', cfg.ui, CATALOG.uiOverlays);
  assertOneOf('api-style', cfg.apiStyle, CATALOG.apiStyles);
  assertOneOf('orm', cfg.orm, CATALOG.ormOverlays);
  assertOneOf('auth', cfg.auth, CATALOG.authOverlays);
  assertOneOf('rails-mode', cfg.railsMode, CATALOG.railsModes);
  if (cfg.web) assertOneOf('web', cfg.web, CATALOG.webStacks);
  if (cfg.api) assertOneOf('api', cfg.api, CATALOG.apiStacks);
  for (const mod of cfg.modules) {
    assertOneOf('module', mod, CATALOG.modules);
  }
  if (cfg.composition === 'fullstack-monorepo' && (!cfg.web || !cfg.api)) {
    throw new Error('fullstack-monorepo requires both --web and --api');
  }
  if (cfg.composition === 'multi-service-monorepo') {
    if (!cfg.services || cfg.services.length === 0) {
      throw new Error('multi-service-monorepo requires at least one service via --services');
    }
    const names = new Set<string>();
    const ports = new Set<number>();
    for (const svc of cfg.services) {
      if (!SERVICE_NAME_REGEX.test(svc.name)) {
        throw new Error(`Invalid service name "${svc.name}". Must match ${SERVICE_NAME_REGEX}`);
      }
      assertOneOf(`service(${svc.name}).stack`, svc.stack, CATALOG.apiStacks);
      if (names.has(svc.name)) {
        throw new Error(`Duplicate service name "${svc.name}"`);
      }
      if (ports.has(svc.port)) {
        throw new Error(`Duplicate service port ${svc.port} for "${svc.name}"`);
      }
      names.add(svc.name);
      ports.add(svc.port);
    }
  }
  if (cfg.composition === 'web-only' && !cfg.web) {
    throw new Error('web-only requires --web');
  }
  if (cfg.composition === 'api-only' && !cfg.api) {
    throw new Error('api-only requires --api');
  }
  return cfg;
}

export async function resolveConfig(
  parsed: ParsedArgs,
  defaults: { targetDir: string; inPlace: boolean },
): Promise<InitConfig> {
  const f = parsed.flags;
  const interactive = !parsed.yes && stdin.isTTY;

  const ask = async (rl: ReturnType<typeof createInterface> | null, q: string, def: string) => {
    if (!rl) return def;
    const ans = (await rl.question(`${q} [${def}]: `)).trim();
    return ans || def;
  };

  const rl = interactive ? createInterface({ input: stdin, output: stdout }) : null;
  try {
    const composition = (f['composition'] ??
      (await ask(rl, `Composition (${CATALOG.compositions.join('|')})`, 'fullstack-monorepo'))) as CompositionId;

    const web: WebStackId | undefined =
      composition === 'api-only'
        ? undefined
        : ((f['web'] ?? (await ask(rl, `Web stack (${CATALOG.webStacks.join('|')})`, 'nextjs'))) as WebStackId);

    const slug = f['slug'] ?? (await ask(rl, 'Project slug (kebab-case)', 'my-app'));

    let api: ApiStackId | undefined;
    let services: ServiceSpec[] = [];
    if (composition === 'multi-service-monorepo') {
      const rawServices =
        f['services'] ?? (await ask(rl, 'Services (name:stack comma-separated)', 'api:nestjs,billing:rails'));
      services = parseServicesSpec(rawServices, slug);
      api = services[0]?.stack;
    } else if (composition !== 'web-only') {
      api = (f['api'] ?? (await ask(rl, `API stack (${CATALOG.apiStacks.join('|')})`, 'nestjs'))) as ApiStackId;
    }

    const ui = (f['ui'] ?? (web ? await ask(rl, `UI overlay (${CATALOG.uiOverlays.join('|')})`, 'shadcn') : 'shadcn')) as UiOverlayId;
    const defaultApiStyle = composition === 'multi-service-monorepo' || api === 'rails' ? 'rest' : 'graphql';
    const apiStyle = (f['api-style'] ??
      (api === 'rails' && composition !== 'multi-service-monorepo'
        ? 'rest'
        : await ask(rl, `API style (${CATALOG.apiStyles.join('|')})`, defaultApiStyle))) as ApiStyleId;
    const orm = (f['orm'] ??
      (services.some((s) => s.stack === 'nestjs') || api === 'nestjs'
        ? await ask(rl, `ORM overlay (${CATALOG.ormOverlays.join('|')})`, 'prisma')
        : 'prisma')) as OrmOverlayId;
    const railsMode = (f['rails-mode'] ??
      (services.some((s) => s.stack === 'rails') || api === 'rails'
        ? await ask(rl, `Rails mode (${CATALOG.railsModes.join('|')})`, defaultRailsMode(composition))
        : defaultRailsMode(composition))) as RailsModeId;
    const auth = (f['auth'] ?? (await ask(rl, `Auth overlay (${CATALOG.authOverlays.join('|')})`, 'default'))) as AuthOverlayId;
    const visibility = (f['visibility'] ??
      (await ask(rl, `Repository visibility (${CATALOG.visibilities.join('|')})`, 'private'))) as VisibilityId;

    const rawModules = f['modules'] ?? (await ask(rl, `Modules (comma-separated: ${CATALOG.modules.join(',')}|none)`, 'none'));
    const modules = rawModules
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && s !== 'none') as ModuleId[];

    const name = f['name'] ?? (await ask(rl, 'Project display name', 'My App'));
    const owner = f['owner'] ?? (await ask(rl, 'GitHub owner', 'ricardobizerra'));

    return validateConfig({
      targetDir: defaults.targetDir,
      inPlace: defaults.inPlace,
      name,
      slug,
      owner,
      visibility,
      composition,
      web,
      api,
      services,
      ui,
      apiStyle,
      orm,
      auth,
      railsMode,
      modules,
      skipSkills: parsed.skipSkills,
    });
  } finally {
    rl?.close();
  }
}
