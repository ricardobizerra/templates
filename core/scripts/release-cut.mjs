#!/usr/bin/env node
/**
 * scripts/release-cut.mjs
 *
 * Automated lockstep SemVer release-cut calculator and PR orchestrator.
 * Zero external dependencies (Node 22 ESM).
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = process.cwd();
const VERSION_SCRIPT = resolve(__dirname, 'version.mjs');
const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/;
const RELEASE_BRANCH_RE = /^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const VALID_OVERRIDES = new Set(['auto', 'patch', 'minor', 'major']);
const PRERELEASE_ID_RE = /^[0-9A-Za-z-]+$/;
const BUMP_RANK = { none: 0, patch: 1, minor: 2, major: 3 };

export function isReleaseBranch(ref) {
  return typeof ref === 'string' && (RELEASE_BRANCH_RE.test(ref) || ref.startsWith('chore/release-'));
}

export function parseSemver(version) {
  if (typeof version !== 'string') throw new Error(`Invalid SemVer version: ${String(version)}`);
  const clean = version.trim().replace(/^v/, '');
  const match = clean.match(SEMVER_RE);
  if (!match) throw new Error(`Invalid SemVer version: "${version}"`);
  const preRaw = match[4] || '';
  const preParts = preRaw ? preRaw.split('.') : [];
  return {
    major: Number.parseInt(match[1], 10),
    minor: Number.parseInt(match[2], 10),
    patch: Number.parseInt(match[3], 10),
    preId: preParts[0] || '',
    preNum: preParts.length > 1 && /^\d+$/.test(preParts[1]) ? Number.parseInt(preParts[1], 10) : preRaw ? 1 : 0,
    raw: clean,
  };
}

export function formatSemver({ major, minor, patch, preId = '', preNum = 0 }) {
  const base = `${major}.${minor}.${patch}`;
  return preId ? `${base}-${preId}.${preNum || 1}` : base;
}

function formatTargetVersion(current, bump, preId) {
  const next =
    bump === 'major'
      ? { major: current.major + 1, minor: 0, patch: 0 }
      : bump === 'minor'
        ? { major: current.major, minor: current.minor + 1, patch: 0 }
        : { major: current.major, minor: current.minor, patch: current.patch + 1 };
  return formatSemver({ ...next, preId, preNum: preId ? 1 : 0 });
}

export function classifyPrBump(pr) {
  const title = (pr?.title || '').trim();
  const body = (pr?.body || '').trim();
  const labels = (pr?.labels || []).map((l) => (typeof l === 'string' ? l : l?.name || '').toLowerCase());
  if (labels.includes('breaking') || /\bBREAKING CHANGE\b/.test(title) || /\bBREAKING CHANGE\b/.test(body)) {
    return { bump: 'major', prefix: 'Breaking', reason: 'breaking label or BREAKING CHANGE' };
  }
  const m = title.match(/^\[([A-Za-z]+)\]/);
  if (m) {
    if (m[1] === 'Feature') return { bump: 'minor', prefix: m[1], reason: '[Feature] PR' };
    if (['Fix', 'Perf', 'Refactor'].includes(m[1])) return { bump: 'patch', prefix: m[1], reason: `[${m[1]}] PR` };
    if (['Chore', 'Docs', 'Test', 'Release'].includes(m[1])) return { bump: 'none', prefix: m[1], reason: `[${m[1]}] PR` };
  }
  if (/^feat(\(.+\))?(!)?:/i.test(title)) {
    return { bump: title.includes('!:') ? 'major' : 'minor', prefix: 'feat', reason: 'Conventional commit' };
  }
  if (/^(fix|perf|refactor)(\(.+\))?:/i.test(title)) {
    return { bump: 'patch', prefix: 'fix', reason: 'Conventional commit' };
  }
  return { bump: 'none', prefix: 'Other', reason: 'No bump prefix' };
}

export function hasSchemaOrMigrationChanges(changedFiles) {
  return (changedFiles || []).some(
    (f) => f.startsWith('api/prisma/') || f.startsWith('api/db/migrate/') || f === 'api/src/lib/graphql/schema.gql' || f === 'api/openapi.yaml',
  );
}

export function computeNextRelease({ currentVersion, prs = [], changedFiles = [], bumpOverride = 'auto', prerelease = 'none' }) {
  const override = (bumpOverride || 'auto').trim().toLowerCase();
  if (!VALID_OVERRIDES.has(override)) throw new Error(`Invalid bumpOverride "${bumpOverride}".`);
  const normalizedPre = (prerelease || '').trim() === 'none' ? '' : (prerelease || '').trim();
  if (normalizedPre && !PRERELEASE_ID_RE.test(normalizedPre)) throw new Error(`Invalid prerelease "${prerelease}".`);

  const current = parseSemver(currentVersion);
  const warnings = [];
  const classified = prs.map((pr) => ({ number: pr.number, title: pr.title, ...classifyPrBump(pr) }));
  let rawBump = 'none';
  for (const item of classified) {
    if (BUMP_RANK[item.bump] > BUMP_RANK[rawBump]) rawBump = item.bump;
  }

  let effectiveBump = rawBump;
  if (override !== 'auto') {
    effectiveBump = override;
  } else if (current.major === 0 && rawBump === 'major') {
    effectiveBump = 'minor';
    warnings.push('Breaking change on 0.y.z clamped to minor. Use bump_override=major to cut 1.0.0.');
  }

  let nextVersion = current.raw;
  let shouldRelease = true;

  if (current.preId) {
    const needsEscalation =
      (effectiveBump === 'major' && (current.minor > 0 || current.patch > 0)) ||
      (effectiveBump === 'minor' && current.patch > 0);
    if (normalizedPre === current.preId && override === 'auto') {
      if (effectiveBump === 'none') shouldRelease = false;
      else nextVersion = needsEscalation ? formatTargetVersion(current, effectiveBump, normalizedPre) : formatSemver({ ...current, preNum: current.preNum + 1 });
    } else if (!normalizedPre && override === 'auto') {
      nextVersion = needsEscalation ? formatTargetVersion(current, effectiveBump, '') : formatSemver({ major: current.major, minor: current.minor, patch: current.patch });
    } else {
      nextVersion = formatTargetVersion(current, effectiveBump === 'none' ? 'patch' : effectiveBump, normalizedPre);
    }
  } else if (effectiveBump === 'none') {
    shouldRelease = false;
    warnings.push('No releasable changes found since last tag.');
  } else {
    nextVersion = formatTargetVersion(current, effectiveBump, normalizedPre);
  }

  if (shouldRelease && effectiveBump === 'patch' && hasSchemaOrMigrationChanges(changedFiles)) {
    warnings.push('Schema/migration or API contract changed while computed bump is "patch".');
  }

  return { shouldRelease, currentVersion: current.raw, nextVersion, bumpType: effectiveBump, rawBump, warnings, classified };
}

export function findStaleReleasePrs(openPrs, targetBranch) {
  return (openPrs || []).filter((pr) => isReleaseBranch(pr?.head?.ref || '') && pr.head.ref !== targetBranch);
}

function git(args, { token = '', allowFailure = false } = {}) {
  const gitArgs = [...args];
  if (token && ['fetch', 'push', 'ls-remote'].includes(args[0])) {
    const authB64 = Buffer.from(`x-access-token:${token}`).toString('base64');
    gitArgs.unshift('-c', `http.https://github.com/.extraheader=AUTHORIZATION: basic ${authB64}`);
  }
  try {
    return execFileSync('git', gitArgs, { cwd: ROOT_DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  } catch (err) {
    if (allowFailure) return '';
    throw new Error(`git ${args.join(' ')} failed: ${err.stderr || err.message}`);
  }
}

async function githubRequest(endpoint, { method = 'GET', body, token }) {
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo || !token) throw new Error('GITHUB_REPOSITORY and token are required.');
  const res = await fetch(`https://api.github.com/repos/${repo}${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': `${repo}-release-cut`,
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`GitHub API ${method} ${endpoint} failed (${res.status}): ${await res.text()}`);
  return res.json();
}

async function runCli() {
  const dryRun = process.argv.includes('--dry-run') || process.env.DRY_RUN === 'true';
  const bumpOverride = process.env.BUMP_OVERRIDE || 'auto';
  const prerelease = process.env.PRERELEASE || 'none';
  const token = process.env.APP_TOKEN || process.env.GITHUB_TOKEN || '';

  const rootPkg = JSON.parse(readFileSync(resolve(ROOT_DIR, 'package.json'), 'utf8'));
  const latestTag = git(['describe', '--tags', '--abbrev=0', '--match', 'v*'], { allowFailure: true });
  const changedFiles = latestTag ? git(['diff', '--name-only', `${latestTag}..HEAD`], { allowFailure: true }).split('\n').filter(Boolean) : [];
  const prs = [];
  if (token && process.env.GITHUB_REPOSITORY) {
    const tagDate = latestTag ? git(['log', '-1', '--format=%cI', latestTag], { allowFailure: true }) : '';
    const closedPrs = await githubRequest('/pulls?state=closed&base=main&sort=updated&direction=desc&per_page=100', { token });
    for (const pr of closedPrs) {
      if (pr.merged_at && !isReleaseBranch(pr.head?.ref || '') && (!tagDate || pr.merged_at > tagDate)) prs.push(pr);
    }
  }

  const plan = computeNextRelease({ currentVersion: rootPkg.version, prs, changedFiles, bumpOverride, prerelease });
  console.log(`current=v${plan.currentVersion} next=v${plan.nextVersion} bump=${plan.bumpType} shouldRelease=${plan.shouldRelease}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Release Cut Plan\n- Current: \`v${plan.currentVersion}\`\n- Next: \`v${plan.nextVersion}\` (\`${plan.bumpType}\`)\n`, 'utf8');
  }
  if (!plan.shouldRelease || dryRun) return;

  const branchName = `v${plan.nextVersion}`;
  const manifests = ['package.json', 'api/package.json', 'web/package.json'].filter((f) => existsSync(resolve(ROOT_DIR, f)));
  git(['checkout', '-B', branchName]);
  execFileSync('node', [VERSION_SCRIPT, 'bump', plan.nextVersion], { cwd: ROOT_DIR, stdio: 'inherit' });
  if (git(['status', '--porcelain', ...manifests])) {
    git(['add', ...manifests]);
    git(['commit', '-m', `chore(release): bump version to v${plan.nextVersion}`]);
  }
  git(['push', '-u', 'origin', branchName], { token });

  const body = `## Summary\n\nAutomated release cut from \`v${plan.currentVersion}\` to \`v${plan.nextVersion}\` (\`${plan.bumpType}\`).\n`;
  const repo = process.env.GITHUB_REPOSITORY;
  const existing = await githubRequest(`/pulls?state=open&head=${encodeURIComponent(`${repo.split('/')[0]}:${branchName}`)}`, { token });
  const pr = existing.length
    ? await githubRequest(`/pulls/${existing[0].number}`, { method: 'PATCH', body: { title: `[Release] v${plan.nextVersion}`, body }, token })
    : await githubRequest('/pulls', { method: 'POST', body: { title: `[Release] v${plan.nextVersion}`, body, head: branchName, base: 'main' }, token });

  const openMain = await githubRequest('/pulls?state=open&base=main&per_page=100', { token });
  for (const stale of findStaleReleasePrs(openMain, branchName)) {
    await githubRequest(`/pulls/${stale.number}`, { method: 'PATCH', body: { state: 'closed' }, token });
    git(['push', 'origin', '--delete', stale.head.ref], { token, allowFailure: true });
  }
  console.log(`Release PR ready: #${pr.number} ${pr.html_url}`);
}

export function runSelfTest() {
  assert.equal(computeNextRelease({ currentVersion: '0.6.0', prs: [{ number: 1, title: '[Feature] X' }] }).nextVersion, '0.7.0');
  assert.equal(computeNextRelease({ currentVersion: '0.6.0', prs: [{ number: 2, title: '[Fix] Y' }] }).nextVersion, '0.6.1');
  assert.equal(computeNextRelease({ currentVersion: '0.6.0', prs: [{ number: 3, title: '[Docs] Z' }] }).shouldRelease, false);
  assert.equal(computeNextRelease({ currentVersion: '0.6.0', prs: [{ number: 4, title: '[Feature] B', labels: ['breaking'] }] }).nextVersion, '0.7.0');
  assert.equal(computeNextRelease({ currentVersion: '0.6.0', prs: [{ number: 4, title: '[Feature] B', labels: ['breaking'] }], bumpOverride: 'major' }).nextVersion, '1.0.0');
  assert.equal(computeNextRelease({ currentVersion: '0.7.0-rc.1', prs: [{ number: 5, title: '[Fix] F' }], prerelease: 'rc' }).nextVersion, '0.7.0-rc.2');
  assert.equal(computeNextRelease({ currentVersion: '0.7.0-rc.2', prs: [], prerelease: 'none' }).nextVersion, '0.7.0');
  assert.equal(computeNextRelease({ currentVersion: '0.7.1-rc.1', prs: [{ number: 6, title: '[Feature] G' }], prerelease: 'rc' }).nextVersion, '0.8.0-rc.1');
  assert.equal(computeNextRelease({ currentVersion: '0.6.0', prs: [{ number: 7, title: '[Fix] API' }], changedFiles: ['api/openapi.yaml'] }).warnings.length, 1);
  assert.throws(() => computeNextRelease({ currentVersion: '0.6.0', bumpOverride: 'invalid' }));
  assert.deepEqual(findStaleReleasePrs([{ number: 1, head: { ref: 'v0.7.0-rc.1' } }, { number: 2, head: { ref: 'v0.8.0-rc.1' } }], 'v0.8.0-rc.1').map((p) => p.number), [1]);
  console.log('release-cut.mjs --self-test passed.');
}

const isDirectRun = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  if (process.argv.includes('--self-test')) runSelfTest();
  else runCli().catch((err) => { console.error('Release Cut failed:', err.message); process.exit(1); });
}
