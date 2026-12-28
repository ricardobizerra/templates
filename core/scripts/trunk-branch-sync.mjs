#!/usr/bin/env node
// scripts/trunk-branch-sync.mjs
// Merges main into active unmerged remote topic branches (ahead > 0 && behind > 0).
// Zero external dependencies (Node 22).

import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

export const BASE_BRANCH = 'main';
const EXCLUDED = new Set(['main', 'HEAD']);
const RELEASE_RE = /^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const DRY_RUN = process.argv.includes('--dry-run');

export function isReleaseBranch(branch) {
  return RELEASE_RE.test(branch) || branch.startsWith('chore/release-');
}

export function shouldSyncBranch(branch, { ahead, behind }) {
  if (!branch || EXCLUDED.has(branch) || isReleaseBranch(branch)) return false;
  return ahead > 0 && behind > 0;
}

export function buildSyncCommitMessage(branch) {
  return `chore(git): sync ${BASE_BRANCH} into ${branch}`;
}

export function buildGitArgs(args, token = process.env.APP_TOKEN || process.env.GITHUB_TOKEN) {
  const gitArgs = [...args];
  if (token && ['fetch', 'push', 'pull', 'ls-remote'].includes(args[0])) {
    const authB64 = Buffer.from(`x-access-token:${token}`).toString('base64');
    gitArgs.unshift('-c', `http.https://github.com/.extraheader=AUTHORIZATION: basic ${authB64}`);
  }
  return gitArgs;
}

export function classifyConflictedFiles(paths) {
  const result = { lockfile: [], manual: [], allRegenerable: false };
  for (const raw of paths) {
    const norm = raw.replace(/\\/g, '/').trim();
    if (!norm) continue;
    if (norm === 'bun.lock') result.lockfile.push(norm);
    else result.manual.push(norm);
  }
  result.allRegenerable = result.manual.length === 0;
  return result;
}

function runGit(args, allowFailure = false) {
  try {
    return execFileSync('git', buildGitArgs(args), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  } catch (err) {
    if (allowFailure) return null;
    throw new Error(`git ${args.join(' ')} failed: ${err.stderr || err.message}`);
  }
}

export async function syncBaseBranch({ dryRun = DRY_RUN } = {}) {
  runGit(['fetch', '--prune', 'origin']);
  const mainSha = runGit(['rev-parse', `origin/${BASE_BRANCH}`]);
  const raw = runGit(['for-each-ref', '--format=%(refname:short)', 'refs/remotes/origin/']);
  const branches = raw.split('\n').map((r) => r.replace(/^origin\//, '').trim()).filter((b) => b && b !== 'origin' && b !== 'HEAD');

  const results = [];
  for (const branch of branches.sort()) {
    if (EXCLUDED.has(branch) || isReleaseBranch(branch)) continue;
    const counts = runGit(['rev-list', '--left-right', '--count', `origin/${BASE_BRANCH}...origin/${branch}`], true);
    if (!counts) continue;
    const [behindStr, aheadStr] = counts.split(/\s+/);
    const behind = Number.parseInt(behindStr, 10) || 0;
    const ahead = Number.parseInt(aheadStr, 10) || 0;
    if (!shouldSyncBranch(branch, { ahead, behind })) continue;
    if (dryRun) {
      results.push({ branch, status: 'dry-run', ahead, behind });
      continue;
    }
    try {
      runGit(['checkout', '-B', branch, `origin/${branch}`]);
      let clean = true;
      try {
        execFileSync('git', ['merge', '--no-commit', '--no-ff', `origin/${BASE_BRANCH}`], { stdio: ['ignore', 'pipe', 'pipe'] });
      } catch {
        clean = false;
      }
      if (!clean) {
        const conflicted = runGit(['diff', '--name-only', '--diff-filter=U']).split('\n').filter(Boolean);
        const classified = classifyConflictedFiles(conflicted);
        if (!classified.allRegenerable) {
          runGit(['merge', '--abort'], true);
          results.push({ branch, status: 'conflict-skipped', manual: classified.manual });
          continue;
        }
        runGit(['checkout', '--theirs', '--', ...classified.lockfile]);
        execFileSync('bun', ['install', '--lockfile-only'], { stdio: 'inherit' });
      }
      runGit(['add', '-A']);
      runGit(['commit', '--no-verify', '-m', buildSyncCommitMessage(branch)]);
      runGit(['push', 'origin', branch]);
      results.push({ branch, status: 'synced' });
    } catch (err) {
      runGit(['merge', '--abort'], true);
      results.push({ branch, status: 'error', error: err.message });
    }
  }

  if (process.env.GITHUB_STEP_SUMMARY) {
    const lines = [`## Trunk-to-Branch Sync (\`${BASE_BRANCH}\` @ \`${mainSha.slice(0, 8)}\`)`, ''];
    for (const r of results) lines.push(`- \`${r.branch}\`: \`${r.status}\``);
    if (!results.length) lines.push('- All active unmerged branches are up to date.');
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
  }
  return { mainSha, results };
}

export function runSelfTest() {
  const assert = (c, m) => { if (!c) throw new Error(`trunk-branch-sync self-test failed: ${m}`); };
  assert(shouldSyncBranch('feature/x', { ahead: 2, behind: 1 }) === true, 'active topic syncs');
  assert(shouldSyncBranch('fix/merged', { ahead: 0, behind: 5 }) === false, 'merged skips');
  assert(shouldSyncBranch('v1.0.0', { ahead: 1, behind: 1 }) === false, 'release branch skips');
  assert(shouldSyncBranch('main', { ahead: 1, behind: 1 }) === false, 'main skips');
  assert(classifyConflictedFiles(['bun.lock']).allRegenerable === true, 'bun.lock regenerable');
  assert(classifyConflictedFiles(['bun.lock', 'src/index.ts']).allRegenerable === false, 'source conflict manual');
  assert(buildGitArgs(['fetch', 'origin'], 'tok')[0] === '-c', 'ephemeral auth header on remote');
  assert(buildGitArgs(['rev-parse', 'HEAD'], 'tok')[0] === 'rev-parse', 'no auth header on local');
  assert(buildSyncCommitMessage('feature/a') === 'chore(git): sync main into feature/a', 'commit message');
  console.log('trunk-branch-sync.mjs --self-test passed.');
}

const isDirectRun = process.argv[1] && process.argv[1].endsWith('trunk-branch-sync.mjs');
if (isDirectRun) {
  if (process.argv.includes('--self-test')) runSelfTest();
  else syncBaseBranch().catch((err) => { console.error('Fatal error in trunk-branch-sync:', err); process.exit(1); });
}
