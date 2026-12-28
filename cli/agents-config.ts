import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { HEAVY_RUNNERS, type InitConfig } from './catalog';

export function writeAgentDocs(cfg: InitConfig): void {
  const agentsDir = path.join(cfg.targetDir, 'docs', 'agents');
  mkdirSync(agentsDir, { recursive: true });

  const stackLines = [
    '# Stack Configuration',
    '',
    `- **Composition:** \`${cfg.composition}\``,
    `- **Web Stack:** \`${cfg.web ?? 'none'}\``,
    cfg.web ? `- **UI Overlay:** \`${cfg.ui}\`` : null,
    cfg.web ? `- **API Client Overlay:** \`${cfg.apiStyle}\`` : null,
    cfg.composition === 'multi-service-monorepo'
      ? [
          '',
          '## Services',
          '',
          '| Service | Stack | Port | Route Prefix | Postgres DB | Redis DB |',
          '| :--- | :--- | :--- | :--- | :--- | :--- |',
          ...cfg.services.map(
            (s) => `| \`${s.name}\` | \`${s.stack}\` | \`${s.port}\` | \`/${s.name}/*\` | \`${s.dbName}\` | \`${s.redisDb}\` |`,
          ),
          '',
        ].join('\n')
      : `- **API Stack:** \`${cfg.api ?? 'none'}\``,
    cfg.api === 'nestjs' || cfg.services.some((s) => s.stack === 'nestjs') ? `- **ORM Overlay:** \`${cfg.orm}\`` : null,
    cfg.api === 'nestjs' || cfg.services.some((s) => s.stack === 'nestjs') ? `- **API Style Overlay:** \`${cfg.apiStyle}\`` : null,
    cfg.api === 'rails' || cfg.services.some((s) => s.stack === 'rails') ? `- **Rails Mode Overlay:** \`${cfg.railsMode}\`` : null,
    `- **Auth Overlay:** \`${cfg.auth}\``,
    `- **Modules:** ${cfg.modules.length ? cfg.modules.map((m) => `\`${m}\``).join(', ') : '`none`'}`,
    `- **Execution Mode:** Dockerized via \`docker compose\``,
  ].filter(Boolean);

  writeFileSync(path.join(agentsDir, 'stack.md'), stackLines.join('\n') + '\n', 'utf8');

  writeFileSync(
    path.join(agentsDir, 'verification.md'),
    [
      '# Verification Configuration',
      '',
      `- **Heavy CI Runner:** \`${HEAVY_RUNNERS[cfg.visibility]}\` (visibility: \`${cfg.visibility}\`)`,
      '- **Required Status Check:** `Build, Gate Checks & E2E`',
      '- **Gates:** `bash scripts/ci-gates.sh all`',
      '- **Zero Flakiness:** `retries: 0`, zero skips, zero arbitrary sleeps.',
      '- **Three-Round Fix Cap:** Halt and escalate after 3 failed attempts.',
      '',
    ].join('\n'),
    'utf8',
  );

  writeFileSync(
    path.join(agentsDir, 'git-workflow.md'),
    [
      '# Git Workflow Configuration',
      '',
      '- **Trunk Branch:** `main`',
      '- **Topology:** single-trunk (`topic -> main` PRs with `--no-ff`)',
      '- **Branch Audit:** `bun run git:check`',
      '- **Allowed Prefixes:** `feature/`, `fix/`, `chore/`, `refactor/`, `docs/`, `test/`, `perf/`, `deps/`',
      '',
    ].join('\n'),
    'utf8',
  );

  writeFileSync(
    path.join(agentsDir, 'issue-tracker.md'),
    [
      '# Issue Tracker Configuration',
      '',
      '- **Tracker:** Linear (configure `LINEAR_API_KEY`, `LINEAR_TEAM_ID`, `LINEAR_PROJECT_ID`)',
      '- **Sync Workflow:** `.github/workflows/linear-sync.yml`',
      '',
    ].join('\n'),
    'utf8',
  );

  writeFileSync(
    path.join(agentsDir, 'domain.md'),
    [
      '# Domain Configuration',
      '',
      '- **Glossary:** `GLOSSARY.md`',
      '- **ADRs:** `docs/adr/`',
      '- **UI Language:** Portuguese by default; English code, docs, commits, and PRs.',
      '',
    ].join('\n'),
    'utf8',
  );
}

export function installLockedSkills(cfg: InitConfig): void {
  if (cfg.skipSkills) return;
  const lockPath = path.join(cfg.targetDir, 'skills-lock.json');
  if (!existsSync(lockPath)) return;
  JSON.parse(readFileSync(lockPath, 'utf8'));
  spawnSync('npx', ['--yes', 'skills', 'install'], {
    cwd: cfg.targetDir,
    stdio: 'inherit',
  });
}
