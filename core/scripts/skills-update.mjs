#!/usr/bin/env node
// scripts/skills-update.mjs
// Automated Agent Skills Ratchet orchestrator (agent/skills-update -> main).
// Zero external dependencies (Node 22).

import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync, rmSync } from 'node:fs';
import { isProtectedPath } from './check-verification-integrity.mjs';

const GITHUB_API_URL = process.env.GITHUB_API_URL || 'https://api.github.com';
const GITHUB_REPOSITORY = process.env.GITHUB_REPOSITORY || '';
const GITHUB_TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || process.env.APP_TOKEN || '';
const DEFAULT_TOKEN = process.env.APP_TOKEN || GITHUB_TOKEN;

export const BASE_BRANCH = 'main';
export const TARGET_BRANCH = 'agent/skills-update';
export const ROLLING_PR_TITLE = '[Chore] Update tracked agent skills from skills-lock.json';
const DRY_RUN = process.argv.includes('--dry-run');

export function buildGitArgs(args, token = DEFAULT_TOKEN) {
  const gitArgs = [...args];
  if (token && ['fetch', 'push', 'pull', 'ls-remote'].includes(args[0])) {
    const authB64 = Buffer.from(`x-access-token:${token}`).toString('base64');
    gitArgs.unshift('-c', `http.https://github.com/.extraheader=AUTHORIZATION: basic ${authB64}`);
  }
  return gitArgs;
}

export function diffSkillsLock(beforeLock, afterLock) {
  const before = beforeLock?.skills || {};
  const after = afterLock?.skills || {};
  const changes = [];
  for (const name of [...new Set([...Object.keys(before), ...Object.keys(after)])].sort()) {
    const prev = before[name];
    const curr = after[name];
    if (!prev && curr) changes.push({ name, source: curr.source || 'unknown', changeType: 'added', previousHash: null, currentHash: curr.computedHash || null });
    else if (prev && !curr) changes.push({ name, source: prev.source || 'unknown', changeType: 'removed', previousHash: prev.computedHash || null, currentHash: null });
    else if (prev && curr && prev.computedHash !== curr.computedHash) changes.push({ name, source: curr.source || prev.source || 'unknown', changeType: 'updated', previousHash: prev.computedHash || null, currentHash: curr.computedHash || null });
  }
  return changes;
}

export function filterDisallowedSkillDirt(paths) {
  const allowed = [];
  const disallowed = [];
  for (const raw of paths) {
    const norm = raw.replace(/\\/g, '/').replace(/^\.\//, '').trim();
    if (!norm) continue;
    const inScope = norm === 'skills-lock.json' || norm.startsWith('.agents/skills/');
    const protectedCheck = typeof isProtectedPath === 'function' ? isProtectedPath(norm) : false;
    if (!inScope || protectedCheck) disallowed.push(norm);
    else allowed.push(norm);
  }
  return { allowed, disallowed };
}

export function preserveLinearMarker(existingBody, newBody) {
  const m = (existingBody || '').match(/^(?:Closes\s+[A-Z]+-\d+\s*\n+)?(?:<!--\s*linear-issue-id:\s*[A-Z]+-\d+\s*-->\s*\n*)/i);
  return m ? `${m[0].trimEnd()}\n\n${newBody}` : newBody;
}

export function buildSkillsUpdatePrBody({ updatedSkills = [], mainSha = '', targetSha = '' }) {
  const lines = [
    '## Summary',
    '',
    `Automated skill synchronization on \`${TARGET_BRANCH}\` (\`${targetSha.slice(0, 8)}\`, synced from \`${BASE_BRANCH}\` \`${mainSha.slice(0, 8)}\`).`,
    '',
  ];
  if (updatedSkills.length) {
    lines.push('### Updated Skills', '');
    for (const s of updatedSkills) {
      lines.push(`- **${s.name}** (\`${s.source}\`, \`${s.changeType}\`): \`${s.previousHash?.slice(0, 8) || 'none'}\` -> \`${s.currentHash?.slice(0, 8) || 'removed'}\``);
    }
  }
  return lines.join('\n');
}

function runGit(args, allowFailure = false) {
  try {
    return execFileSync('git', buildGitArgs(args), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  } catch (err) {
    if (allowFailure) return null;
    throw new Error(`git ${args.join(' ')} failed: ${err.stderr || err.message}`);
  }
}

async function ghRequest(endpoint, options = {}) {
  const res = await fetch(`${GITHUB_API_URL}${endpoint}`, {
    ...options,
    headers: {
      Accept: 'application/vnd.github.v3+json',
      'User-Agent': `${GITHUB_REPOSITORY || 'template'}-skills-update`,
      ...(DEFAULT_TOKEN ? { Authorization: `Bearer ${DEFAULT_TOKEN}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

async function runCli() {
  if (!GITHUB_REPOSITORY) throw new Error('GITHUB_REPOSITORY is required.');
  runGit(['fetch', 'origin', BASE_BRANCH]);
  const mainSha = runGit(['rev-parse', `origin/${BASE_BRANCH}`]);
  const remoteExists = runGit(['ls-remote', '--heads', 'origin', TARGET_BRANCH]);
  if (!remoteExists && !DRY_RUN) {
    runGit(['push', 'origin', `origin/${BASE_BRANCH}:refs/heads/${TARGET_BRANCH}`]);
  }
  if (remoteExists) {
    runGit(['fetch', 'origin', TARGET_BRANCH]);
    runGit(['checkout', '-B', TARGET_BRANCH, `origin/${TARGET_BRANCH}`]);
    try {
      execFileSync('git', ['merge', '--no-edit', '--no-ff', `origin/${BASE_BRANCH}`], { stdio: 'inherit' });
    } catch {
      runGit(['merge', '--abort'], true);
      throw new Error(`Manual conflict syncing ${BASE_BRANCH} into ${TARGET_BRANCH}.`);
    }
  } else {
    runGit(['checkout', '-B', TARGET_BRANCH, `origin/${BASE_BRANCH}`]);
  }

  const beforeLock = JSON.parse(readFileSync('skills-lock.json', 'utf8'));
  const res = spawnSync('npx', ['--yes', 'skills', 'update', '-p', '-y'], { stdio: 'inherit' });
  const dirty = runGit(['status', '--porcelain', '-uall']).split('\n').map((l) => l.slice(3)).filter(Boolean);
  const { allowed, disallowed } = filterDisallowedSkillDirt(dirty);
  for (const p of disallowed) {
    const tracked = runGit(['ls-files', '--error-unmatch', '--', p], true) !== null;
    if (tracked) {
      runGit(['reset', 'HEAD', '--', p], true);
      runGit(['checkout', '--', p]);
    } else {
      rmSync(p, { recursive: true, force: true });
    }
  }

  const afterLock = JSON.parse(readFileSync('skills-lock.json', 'utf8'));
  const updatedSkills = diffSkillsLock(beforeLock, afterLock);
  if (allowed.length === 0) {
    if (res.status !== 0) throw new Error(`npx skills update exited with ${res.status}`);
    console.log('[skills-update] All tracked skills are up to date.');
    return;
  }

  execFileSync('python3', ['scripts/check-docs.py'], { stdio: 'inherit' });
  execFileSync('node', ['scripts/check-verification-integrity.mjs'], { stdio: 'inherit' });
  if (DRY_RUN) {
    console.log(`[skills-update] Dry-run: ${updatedSkills.length} updated skill(s).`);
    return;
  }

  runGit(['add', '--', 'skills-lock.json', '.agents/skills']);
  runGit(['commit', '--no-verify', '-m', 'chore(agents): update tracked skills from skills-lock.json']);
  runGit(['push', 'origin', TARGET_BRANCH]);
  const targetSha = runGit(['rev-parse', 'HEAD']);

  const owner = GITHUB_REPOSITORY.split('/')[0];
  const open = await ghRequest(`/repos/${GITHUB_REPOSITORY}/pulls?state=open&base=${BASE_BRANCH}&head=${encodeURIComponent(`${owner}:${TARGET_BRANCH}`)}`);
  const baseBody = buildSkillsUpdatePrBody({ updatedSkills, mainSha, targetSha });
  if (open.length) {
    await ghRequest(`/repos/${GITHUB_REPOSITORY}/pulls/${open[0].number}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: ROLLING_PR_TITLE, body: preserveLinearMarker(open[0].body, baseBody) }),
    });
  } else {
    await ghRequest(`/repos/${GITHUB_REPOSITORY}/pulls`, {
      method: 'POST',
      body: JSON.stringify({ title: ROLLING_PR_TITLE, head: TARGET_BRANCH, base: BASE_BRANCH, body: baseBody }),
    });
  }
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Agent Skills Ratchet\n- Updated: ${updatedSkills.length}\n`);
  }
}

export function runSelfTest() {
  const assert = (c, m) => { if (!c) throw new Error(`skills-update self-test failed: ${m}`); };
  const diff = diffSkillsLock({ skills: { a: { source: 'x', computedHash: '1' } } }, { skills: { a: { source: 'x', computedHash: '2' } } });
  assert(diff.length === 1 && diff[0].changeType === 'updated', 'diffSkillsLock updated');
  const f = filterDisallowedSkillDirt(['skills-lock.json', '.agents/skills/demo/SKILL.md', 'package.json']);
  assert(f.allowed.length === 2 && f.disallowed.length === 1, 'boundary filtering');
  const merged = preserveLinearMarker('Closes APP-42\n\n<!-- linear-issue-id: APP-42 -->\n\nOld', 'New');
  assert(merged.includes('APP-42') && merged.endsWith('New'), 'preserveLinearMarker');
  console.log('skills-update.mjs --self-test passed.');
}

const isDirectRun = process.argv[1] && process.argv[1].endsWith('skills-update.mjs');
if (isDirectRun) {
  if (process.argv.includes('--self-test')) runSelfTest();
  else runCli().catch((err) => { console.error('Fatal error in skills-update:', err.message); process.exit(1); });
}
