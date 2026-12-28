#!/usr/bin/env node
/**
 * scripts/ci-lane-memo.mjs
 *
 * Deterministic content-addressed lane input digests and hybrid memoization resolver.
 * Zero external dependencies (Node 22 ESM).
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync } from 'node:fs';
import process from 'node:process';
import { classifyFiles } from './ci-classify.mjs';

export function computeLaneDigests(entries) {
  const sorted = [...entries].sort((a, b) => a.path.localeCompare(b.path));
  const hashLane = (pred) => {
    const h = createHash('sha256');
    for (const e of sorted) {
      if (pred(e.path)) h.update(`${e.path}\0${e.sha}\n`);
    }
    return h.digest('hex');
  };
  const shared = new Set(['.github/workflows/ci.yml', 'scripts/ci-gates.sh', 'scripts/ci-classify.mjs', 'scripts/ci-lane-memo.mjs', 'package.json', 'bun.lock']);
  return {
    static: hashLane((p) => shared.has(p) || p.startsWith('api/') || p.startsWith('web/')),
    api: hashLane((p) => shared.has(p) || p.startsWith('api/')),
    web: hashLane((p) => shared.has(p) || p.startsWith('web/')),
  };
}

export function resolveMemo({ event = 'pull_request', changedFiles = [], cacheHits = {}, digests = {} }) {
  if (event !== 'pull_request') {
    return { profile: 'full', runStatic: true, runTests: true, reason: 'dispatch' };
  }
  const profile = classifyFiles(changedFiles);
  if (profile === 'none') {
    return { profile, runStatic: false, runTests: false, reason: 'docs-only' };
  }
  const staticHit = Boolean(cacheHits.static && digests.static);
  const testHit = Boolean((profile === 'api_only' ? cacheHits.api : profile === 'web_only' ? cacheHits.web : cacheHits.api && cacheHits.web) && digests.api && digests.web);
  return {
    profile,
    runStatic: !staticHit,
    runTests: !testHit,
    reason: staticHit || testHit ? 'cache-hit' : 'impacted',
  };
}

function readTreeEntries() {
  const raw = execFileSync('git', ['ls-tree', '-r', 'HEAD'], { encoding: 'utf8' });
  return raw.split('\n').filter(Boolean).map((line) => {
    const [meta, filePath] = line.split('\t');
    return { path: filePath, sha: meta.split(/\s+/)[2] };
  });
}

export function runSelfTest() {
  const assert = (c, m) => { if (!c) throw new Error(`ci-lane-memo self-test failed: ${m}`); };
  const base = [{ path: 'api/src/index.ts', sha: '111' }, { path: 'docs/README.md', sha: '222' }];
  const d1 = computeLaneDigests(base);
  const d2 = computeLaneDigests([{ path: 'api/src/index.ts', sha: '111' }, { path: 'docs/README.md', sha: '333' }]);
  assert(d1.api === d2.api && d1.web === d2.web && d1.static === d2.static, 'docs change must not invalidate digests');
  const d3 = computeLaneDigests([{ path: 'api/src/index.ts', sha: '999' }, { path: 'docs/README.md', sha: '222' }]);
  assert(d1.api !== d3.api && d1.web === d3.web, 'api change invalidates api only');
  assert(resolveMemo({ event: 'pull_request', changedFiles: ['docs/a.md'] }).runTests === false, 'docs skips tests');
  assert(resolveMemo({ event: 'workflow_dispatch', changedFiles: ['docs/a.md'], cacheHits: { static: true, api: true, web: true }, digests: d1 }).runTests === true, 'dispatch bypasses memo');
  assert(resolveMemo({ event: 'pull_request', changedFiles: ['api/src/a.ts'], cacheHits: { static: true, api: true }, digests: d1 }).runTests === false, 'cache hit skips api');
  console.log('ci-lane-memo.mjs --self-test passed.');
}

const isDirectRun = process.argv[1] && process.argv[1].endsWith('ci-lane-memo.mjs');
if (isDirectRun) {
  if (process.argv.includes('--self-test')) {
    runSelfTest();
  } else if (process.argv[2] === 'digests') {
    const digests = computeLaneDigests(readTreeEntries());
    if (process.env.GITHUB_OUTPUT) {
      appendFileSync(process.env.GITHUB_OUTPUT, `digest_static=${digests.static}\ndigest_api=${digests.api}\ndigest_web=${digests.web}\n`);
    }
    console.log(JSON.stringify(digests));
  } else {
    console.log(JSON.stringify(resolveMemo({ event: process.env.GITHUB_EVENT_NAME || 'pull_request' })));
  }
}
