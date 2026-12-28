#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

export const PR_MATRIX = [
  {
    id: 'monorepo-next-shadcn-gql-nest-prisma-private',
    args: [
      '--composition', 'fullstack-monorepo',
      '--web', 'nextjs', '--ui', 'shadcn', '--api-style', 'graphql',
      '--api', 'nestjs', '--orm', 'prisma', '--auth', 'default',
      '--visibility', 'private',
      '--slug', 'sample-private', '--name', 'Sample Private', '--owner', 'ricardobizerra',
    ],
  },
  {
    id: 'monorepo-next-arc-rest-nest-drizzle-modules-public',
    args: [
      '--composition', 'fullstack-monorepo',
      '--web', 'nextjs', '--ui', 'arc-ui', '--api-style', 'rest',
      '--api', 'nestjs', '--orm', 'drizzle', '--auth', 'default',
      '--modules', 'observability,infra-opentofu',
      '--visibility', 'public',
      '--slug', 'sample-public', '--name', 'Sample Public', '--owner', 'ricardobizerra',
    ],
  },
  {
    id: 'api-only-nest-prisma-rest-noauth',
    args: [
      '--composition', 'api-only',
      '--api', 'nestjs', '--orm', 'prisma', '--api-style', 'rest', '--auth', 'none',
      '--visibility', 'private',
      '--slug', 'sample-api', '--name', 'Sample API', '--owner', 'ricardobizerra',
    ],
  },
  {
    id: 'monorepo-next-shadcn-rest-rails-api',
    args: [
      '--composition', 'fullstack-monorepo',
      '--web', 'nextjs', '--ui', 'shadcn', '--api-style', 'rest',
      '--api', 'rails', '--rails-mode', 'api', '--auth', 'default',
      '--visibility', 'private',
      '--slug', 'sample-rails-mono', '--name', 'Sample Rails Mono', '--owner', 'ricardobizerra',
    ],
  },
  {
    id: 'api-only-rails-fullstack-auth',
    args: [
      '--composition', 'api-only',
      '--api', 'rails', '--rails-mode', 'fullstack', '--auth', 'default',
      '--visibility', 'public',
      '--slug', 'sample-rails-full', '--name', 'Sample Rails Full', '--owner', 'ricardobizerra',
    ],
  },
];

function run(cmd, args, cwd = ROOT) {
  const res = spawnSync(cmd, args, { cwd, stdio: 'inherit' });
  if (res.status !== 0) {
    throw new Error(`Command failed (${res.status}): ${cmd} ${args.join(' ')}`);
  }
}

const requestedId = process.argv.includes('--combo')
  ? process.argv[process.argv.indexOf('--combo') + 1]
  : null;
const combos = requestedId ? PR_MATRIX.filter((c) => c.id === requestedId) : PR_MATRIX;
if (combos.length === 0) {
  throw new Error(`No matrix combo found matching "${requestedId}"`);
}

const tmpRoot = mkdtempSync(path.join(os.tmpdir(), 'templates-matrix-'));
try {
  // 1. Direct CLI target-dir mode for every selected combo
  for (const combo of combos) {
    const outDir = path.join(tmpRoot, combo.id);
    console.log(`\n=== Matrix combo (target-dir): ${combo.id} ===`);
    run('bun', ['run', 'cli/index.ts', 'init', outDir, '--yes', '--offline', ...combo.args]);
    run('bash', ['test/verify-generated.sh', outDir, 'false']);
  }

  // 2. Simulated GitHub Template in-place + cleanup mode on the first combo
  if (!requestedId || requestedId === PR_MATRIX[0].id) {
    const cloneDir = path.join(tmpRoot, 'in-place-template-sim');
    console.log('\n=== Matrix combo (in-place GitHub Template simulation) ===');
    cpSync(ROOT, cloneDir, {
      recursive: true,
      verbatimSymlinks: true,
      filter: (src) => !src.includes(`${path.sep}.git`) && !src.includes(`${path.sep}node_modules`),
    });
    run('bun', ['run', 'cli/index.ts', 'init', '--yes', '--offline', ...PR_MATRIX[0].args], cloneDir);
    run('bash', ['test/verify-generated.sh', cloneDir, 'true']);
  }

  console.log('\nAll matrix verification checks passed!');
} finally {
  rmSync(tmpRoot, { recursive: true, force: true });
}
