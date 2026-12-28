import { existsSync, lstatSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

export const TEMPLATE_ROOT_SENTINEL = '.template-repo-root';

export const CLEANUP_ALLOWLIST = [
  'core',
  'stacks',
  'modules',
  'compositions',
  'cli',
  'test',
  'docs/adr/2026-12-27-20-55-00-layered-core-runnable-stacks-and-overlays.md',
  'docs/adr/2026-12-27-20-55-01-dual-mode-single-template-repository.md',
  'docs/adr/2026-12-27-20-55-02-default-harness-opt-in-modules-and-buildpulse.md',
  'docs/adr/2026-12-27-20-55-03-pairwise-matrix-self-verification.md',
  'docs/adr/2026-12-28-00-30-00-multi-service-monorepo-composition.md',
  TEMPLATE_ROOT_SENTINEL,
] as const;

export function cleanupTemplateScaffolding(repoRoot: string): void {
  const sentinelPath = path.join(repoRoot, TEMPLATE_ROOT_SENTINEL);
  if (!existsSync(sentinelPath)) {
    throw new Error(`Refusing cleanup: missing sentinel ${TEMPLATE_ROOT_SENTINEL} in ${repoRoot}`);
  }
  const sentinelStat = lstatSync(sentinelPath);
  if (sentinelStat.isSymbolicLink() || !sentinelStat.isFile()) {
    throw new Error(`Refusing cleanup: ${TEMPLATE_ROOT_SENTINEL} must be a regular file`);
  }

  for (const entry of CLEANUP_ALLOWLIST) {
    const target = path.join(repoRoot, entry);
    if (!existsSync(target)) continue;
    const st = lstatSync(target);
    if (st.isSymbolicLink()) {
      throw new Error(`Refusing cleanup: "${entry}" is a symlink`);
    }
    rmSync(target, { recursive: true, force: false });
  }
}

export function configureGitHooks(repoRoot: string): void {
  if (!existsSync(path.join(repoRoot, '.git'))) return;
  if (!existsSync(path.join(repoRoot, '.githooks'))) return;
  spawnSync('git', ['config', 'core.hooksPath', '.githooks'], {
    cwd: repoRoot,
    stdio: 'ignore',
  });
}
