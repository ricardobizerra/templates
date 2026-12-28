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
  {
    id: 'multi-service-polyglot-next-nest-rails',
    args: [
      '--composition', 'multi-service-monorepo',
      '--web', 'nextjs', '--ui', 'shadcn', '--api-style', 'rest',
      '--services', 'api:nestjs,billing:rails',
      '--orm', 'prisma', '--rails-mode', 'api', '--auth', 'default',
      '--visibility', 'private',
      '--slug', 'sample-polyglot', '--name', 'Sample Polyglot', '--owner', 'ricardobizerra',
    ],
  },
  {
    id: 'api-only-django-rest-auth',
    args: [
      '--composition', 'api-only',
      '--api', 'django', '--rails-mode', 'api', '--auth', 'default',
      '--visibility', 'private',
      '--slug', 'sample-django', '--name', 'Sample Django', '--owner', 'ricardobizerra',
    ],
  },
  {
    id: 'api-only-go-rest-auth',
    args: [
      '--composition', 'api-only',
      '--api', 'go', '--api-style', 'rest', '--auth', 'default',
      '--visibility', 'public',
      '--slug', 'sample-go', '--name', 'Sample Go', '--owner', 'ricardobizerra',
    ],
  },
  {
    id: 'api-only-java-rest-auth',
    args: [
      '--composition', 'api-only',
      '--api', 'java', '--api-style', 'rest', '--auth', 'default',
      '--visibility', 'private',
      '--slug', 'sample-java', '--name', 'Sample Java', '--owner', 'ricardobizerra',
    ],
  },
  {
    id: 'multi-service-all-backends',
    args: [
      '--composition', 'multi-service-monorepo',
      '--web', 'nextjs', '--ui', 'shadcn', '--api-style', 'rest',
      '--services', 'api:nestjs,billing:rails,ml:django,edge:go,ledger:java',
      '--orm', 'prisma', '--rails-mode', 'api', '--auth', 'default',
      '--visibility', 'private',
      '--slug', 'sample-all-stacks', '--name', 'Sample All Stacks', '--owner', 'ricardobizerra',
    ],
  },
];

export function buildNightlyMatrix() {
  const combos = [];
  // Web-only Cartesian
  for (const ui of ['shadcn', 'arc-ui']) {
    for (const apiStyle of ['graphql', 'rest']) {
      for (const auth of ['default', 'none']) {
        combos.push({
          id: `web-${ui}-${apiStyle}-${auth}`,
          args: [
            '--composition', 'web-only',
            '--web', 'nextjs', '--ui', ui, '--api-style', apiStyle, '--auth', auth,
            '--visibility', 'public',
            '--slug', `web-${ui}-${apiStyle}-${auth}`, '--name', 'Nightly Web', '--owner', 'ricardobizerra',
          ],
        });
      }
    }
  }
  // API-only NestJS Cartesian
  for (const orm of ['prisma', 'drizzle']) {
    for (const apiStyle of ['graphql', 'rest']) {
      for (const auth of ['default', 'none']) {
        combos.push({
          id: `api-nest-${orm}-${apiStyle}-${auth}`,
          args: [
            '--composition', 'api-only',
            '--api', 'nestjs', '--orm', orm, '--api-style', apiStyle, '--auth', auth,
            '--visibility', 'private',
            '--slug', `api-nest-${orm}-${apiStyle}-${auth}`, '--name', 'Nightly Nest', '--owner', 'ricardobizerra',
          ],
        });
      }
    }
  }
  // API-only Rails Cartesian
  for (const mode of ['api', 'fullstack']) {
    for (const auth of ['default', 'none']) {
      combos.push({
        id: `api-rails-${mode}-${auth}`,
        args: [
          '--composition', 'api-only',
          '--api', 'rails', '--rails-mode', mode, '--auth', auth,
          '--visibility', 'private',
          '--slug', `api-rails-${mode}-${auth}`, '--name', 'Nightly Rails', '--owner', 'ricardobizerra',
        ],
      });
    }
  }
  // Fullstack monorepo representative module matrix
  for (const modules of ['none', 'observability', 'infra-opentofu', 'observability,infra-opentofu']) {
    const slugMod = modules.replace(/,/g, '-');
    combos.push({
      id: `mono-mod-${slugMod}`,
      args: [
        '--composition', 'fullstack-monorepo',
        '--web', 'nextjs', '--ui', 'shadcn', '--api-style', 'rest',
        '--api', 'nestjs', '--orm', 'prisma', '--auth', 'default',
        '--modules', modules, '--visibility', 'private',
        '--slug', `mono-${slugMod}`, '--name', 'Nightly Mono', '--owner', 'ricardobizerra',
      ],
    });
  }
  return combos;
}

function run(cmd, args, cwd = ROOT) {
  const res = spawnSync(cmd, args, { cwd, stdio: 'inherit' });
  if (res.status !== 0) {
    throw new Error(`Command failed (${res.status}): ${cmd} ${args.join(' ')}`);
  }
}

const modeIdx = process.argv.indexOf('--mode');
const mode = modeIdx !== -1 ? process.argv[modeIdx + 1] : 'pr';
const requestedId = process.argv.includes('--combo')
  ? process.argv[process.argv.indexOf('--combo') + 1]
  : null;

const sourceMatrix = mode === 'nightly' ? buildNightlyMatrix() : PR_MATRIX;
const combos = requestedId ? sourceMatrix.filter((c) => c.id === requestedId) : sourceMatrix;
if (combos.length === 0) {
  throw new Error(`No matrix combo found matching "${requestedId}" (mode=${mode})`);
}

const tmpRoot = mkdtempSync(path.join(os.tmpdir(), 'templates-matrix-'));
try {
  for (const combo of combos) {
    const outDir = path.join(tmpRoot, combo.id);
    console.log(`\n=== Matrix combo (${mode}, target-dir): ${combo.id} ===`);
    run('bun', ['run', 'cli/index.ts', 'init', outDir, '--yes', '--offline', ...combo.args]);
    run('bash', ['test/verify-generated.sh', outDir, 'false']);
  }

  if (mode === 'pr' && (!requestedId || requestedId === PR_MATRIX[0].id)) {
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

  console.log(`\nAll ${combos.length} matrix verification combo(s) passed (mode=${mode})!`);
} finally {
  rmSync(tmpRoot, { recursive: true, force: true });
}
