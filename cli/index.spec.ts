import { describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  applyTokensAndStripSlots,
  deepMergeJson,
  generateComposeServiceSnippets,
  generateDevCaddyfile,
  generateInitDatabasesSql,
  replaceTemplateSlots,
  resolveContainedPath,
} from './compose';
import { TEMPLATE_ROOT_SENTINEL, cleanupTemplateScaffolding } from './cleanup';
import { parseArgs, validateConfig } from './prompts';
import { HEAVY_RUNNERS, parseServicesSpec } from './catalog';

function withTempDir(fn: (dir: string) => void): void {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'templates-cli-test-'));
  try {
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('cli/compose', () => {
  test('deepMergeJson preserves exact version pinning and deduplicates arrays', () => {
    const base = { scripts: { test: 'bun test' }, dependencies: { react: '19.0.0' }, tags: ['a'] };
    const patch = { scripts: { lint: 'oxlint' }, dependencies: { zod: '3.24.0' }, tags: ['a', 'b'] };
    const merged = deepMergeJson(base, patch);
    expect(merged).toEqual({
      scripts: { test: 'bun test', lint: 'oxlint' },
      dependencies: { react: '19.0.0', zod: '3.24.0' },
      tags: ['a', 'b'],
    });
  });

  test('replaceTemplateSlots replaces JS, hash, and block comment markers', () => {
    const input = ['// @template-slot:a', '# @template-slot:b', '/* @template-slot:c */'].join('\n');
    const out = replaceTemplateSlots(input, { a: 'A()', b: 'B()', c: 'C()' });
    expect(out).toBe('A()\nB()\nC()');
  });

  test('resolveContainedPath rejects traversal and absolute paths', () => {
    expect(() => resolveContainedPath('/tmp/root', '../etc/passwd')).toThrow();
    expect(() => resolveContainedPath('/tmp/root', '/etc/passwd')).toThrow();
    expect(resolveContainedPath('/tmp/root', 'web/package.json')).toBe('/tmp/root/web/package.json');
  });

  test('applyTokensAndStripSlots substitutes tokens and removes unused slots', () => {
    withTempDir((dir) => {
      const file = path.join(dir, 'sample.ts');
      writeFileSync(file, 'const name = "__APP_NAME__";\n// @template-slot:unused\nconst slug = "__APP_SLUG__";\n');
      applyTokensAndStripSlots(dir, { __APP_NAME__: 'Acme', __APP_SLUG__: 'acme' });
      const content = readFileSync(file, 'utf8');
      expect(content).toContain('"Acme"');
      expect(content).toContain('"acme"');
      expect(content).not.toContain('@template-slot');
    });
  });
});

describe('cli/prompts', () => {
  test('parseArgs handles flags, --yes, and --offline', () => {
    const parsed = parseArgs(['bun', 'cli/index.ts', 'init', 'my-app', '--yes', '--offline', '--visibility=public']);
    expect(parsed.command).toBe('init');
    expect(parsed.targetDir).toBe('my-app');
    expect(parsed.yes).toBe(true);
    expect(parsed.skipSkills).toBe(true);
    expect(parsed.flags['visibility']).toBe('public');
  });

  test('validateConfig rejects unsafe slugs and owners', () => {
    expect(() =>
      validateConfig({
        targetDir: '/tmp/x',
        inPlace: false,
        name: 'Bad',
        slug: '../evil',
        owner: 'ricardobizerra',
        visibility: 'private',
        composition: 'api-only',
        api: 'nestjs',
        services: [],
        ui: 'shadcn',
        apiStyle: 'rest',
        orm: 'prisma',
        auth: 'none',
        railsMode: 'api',
        modules: [],
        skipSkills: true,
      }),
    ).toThrow();
  });

  test('parseServicesSpec allocates isolated ports, DB names, and Redis DBs', () => {
    const services = parseServicesSpec('api:nestjs,billing:rails', 'my-app');
    expect(services).toEqual([
      { name: 'api', stack: 'nestjs', port: 3333, dbName: 'my_app_api', redisDb: 0 },
      { name: 'billing', stack: 'rails', port: 3334, dbName: 'my_app_billing', redisDb: 1 },
    ]);
    expect(() => parseServicesSpec('api:nestjs,api:rails', 'my-app')).toThrow(/Duplicate/);
    expect(() => parseServicesSpec('BAD_NAME:nestjs', 'my-app')).toThrow(/Invalid service name/);
    expect(() => parseServicesSpec('api:unknown', 'my-app')).toThrow(/Invalid stack/);
  });

  test('multi-service generators emit SQL init, Caddy routes, and Compose blocks', () => {
    const services = parseServicesSpec('api:nestjs,billing:rails', 'acme');
    const sql = generateInitDatabasesSql(services);
    expect(sql).toContain('CREATE DATABASE "acme_api";');
    expect(sql).toContain('CREATE DATABASE "acme_billing";');
    const caddy = generateDevCaddyfile(services, true);
    expect(caddy).toContain('handle_path /api/*');
    expect(caddy).toContain('reverse_proxy billing:3334');
    expect(caddy).toContain('reverse_proxy web:3000');
    const compose = generateComposeServiceSnippets(services);
    expect(compose).toContain('DATABASE_URL: "postgresql://postgres:${POSTGRES_PASSWORD:-postgres}@postgres:5432/acme_billing"');
    expect(compose).toContain('REDIS_URL: "redis://redis:6379/1"');
    expect(compose).toContain('REDIS_KEY_PREFIX: "billing:"');
  });

  test('visibility maps BuildPulse to private repos only', () => {
    expect(HEAVY_RUNNERS.private).toBe('bp-ubuntu-latest-x64-4x');
    expect(HEAVY_RUNNERS.public).toBe('ubuntu-latest');
  });
});

describe('cli/cleanup', () => {
  test('refuses cleanup when sentinel file is missing', () => {
    withTempDir((dir) => {
      mkdirSync(path.join(dir, 'cli'));
      expect(() => cleanupTemplateScaffolding(dir)).toThrow(/missing sentinel/);
      expect(existsSync(path.join(dir, 'cli'))).toBe(true);
    });
  });

  test('refuses cleanup when an allowlisted directory is a symlink', () => {
    withTempDir((dir) => {
      writeFileSync(path.join(dir, TEMPLATE_ROOT_SENTINEL), 'test\n');
      const outside = path.join(dir, 'outside');
      mkdirSync(outside);
      symlinkSync(outside, path.join(dir, 'cli'));
      expect(() => cleanupTemplateScaffolding(dir)).toThrow(/symlink/);
    });
  });

  test('removes only allowlisted scaffolding paths', () => {
    withTempDir((dir) => {
      writeFileSync(path.join(dir, TEMPLATE_ROOT_SENTINEL), 'test\n');
      mkdirSync(path.join(dir, 'cli'));
      mkdirSync(path.join(dir, 'core'));
      writeFileSync(path.join(dir, 'README.md'), 'keep me\n');
      cleanupTemplateScaffolding(dir);
      expect(existsSync(path.join(dir, 'cli'))).toBe(false);
      expect(existsSync(path.join(dir, 'core'))).toBe(false);
      expect(existsSync(path.join(dir, TEMPLATE_ROOT_SENTINEL))).toBe(false);
      expect(existsSync(path.join(dir, 'README.md'))).toBe(true);
    });
  });
});
