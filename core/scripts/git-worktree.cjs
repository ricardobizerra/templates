#!/usr/bin/env node
/**
 * git-worktree.cjs — shared-stack git worktree helper for __APP_SLUG__.
 *
 * Usage:
 *   bun run wt create <prefix/slug>
 *   bun run wt list
 *   bun run wt remove <prefix/slug> [--drop-db --confirm-db=<exact-db-name>]
 *   node scripts/git-worktree.cjs --self-test
 */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');

const CANONICAL_PREFIXES = ['feature/', 'fix/', 'chore/', 'refactor/', 'docs/', 'test/', 'perf/'];
const TRUNK = 'main';
const WORKTREES_DIR = '.worktrees';
const MAX_REDIS_DB = 15;

function isCanonicalBranch(branch) {
  if (!branch || typeof branch !== 'string') return false;
  const slash = branch.indexOf('/');
  const prefix = slash === -1 ? '' : branch.slice(0, slash + 1);
  if (!CANONICAL_PREFIXES.includes(prefix)) return false;
  const topic = branch.slice(slash + 1);
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(topic);
}

function sanitize(value, sep = '-') {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, sep).replace(new RegExp(`^${sep}+|${sep}+$`, 'g'), '');
}

function allocateRedisDb(usedIndices) {
  for (let i = 1; i <= MAX_REDIS_DB; i++) {
    if (!usedIndices.has(i)) return i;
  }
  throw new Error(`No free Redis logical DB index (1..${MAX_REDIS_DB}).`);
}

function tcpFree(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host: '127.0.0.1' });
    socket.once('connect', () => { socket.destroy(); resolve(false); });
    socket.once('error', () => { socket.destroy(); resolve(true); });
    socket.setTimeout(300, () => { socket.destroy(); resolve(true); });
  });
}

async function allocatePorts(baseApi = 3333, baseWeb = 3000, offset = 1) {
  for (let n = offset; n < offset + 100; n++) {
    const [a, w] = await Promise.all([tcpFree(baseApi + n), tcpFree(baseWeb + n)]);
    if (a && w) return { api: baseApi + n, web: baseWeb + n, slot: n };
  }
  throw new Error('No free PORT/DEV_PORT pair found.');
}

function capture(cmd, args, cwd) {
  return execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function mainCheckout() {
  const common = capture('git', ['rev-parse', '--git-common-dir']);
  return path.dirname(path.resolve(common));
}

function runSelfTest() {
  if (!isCanonicalBranch('feature/my-change')) throw new Error('valid branch rejected');
  if (isCanonicalBranch('feat/bad')) throw new Error('alias prefix accepted');
  if (sanitize('feature/My_Task!', '_') !== 'feature_my_task') throw new Error('sanitize failed');
  if (allocateRedisDb(new Set([1, 2])) !== 3) throw new Error('redis allocation failed');
  console.log('git-worktree.cjs --self-test passed.');
}

async function main() {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === '--self-test') {
    runSelfTest();
    return;
  }
  const root = mainCheckout();
  if (cmd === 'list') {
    console.log(capture('git', ['worktree', 'list'], root));
    return;
  }
  if (cmd === 'create') {
    if (!isCanonicalBranch(arg)) throw new Error(`Non-canonical branch "${arg}". Allowed: ${CANONICAL_PREFIXES.join(', ')}`);
    const status = capture('git', ['status', '--porcelain'], root);
    if (status.split('\n').some((l) => l && !l.startsWith('??'))) {
      throw new Error('Uncommitted tracked changes block worktree creation.');
    }
    execFileSync('git', ['fetch', 'origin', TRUNK], { cwd: root, stdio: 'inherit' });
    const wtPath = path.join(root, WORKTREES_DIR, sanitize(arg, '-'));
    fs.mkdirSync(path.dirname(wtPath), { recursive: true });
    execFileSync('git', ['worktree', 'add', '-b', arg, wtPath, TRUNK], { cwd: root, stdio: 'inherit' });
    const used = new Set();
    for (const entry of fs.readdirSync(path.join(root, WORKTREES_DIR))) {
      const stateFile = path.join(root, WORKTREES_DIR, entry, '.worktree.json');
      if (fs.existsSync(stateFile)) {
        const st = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
        if (Number.isInteger(st.redisDb)) used.add(st.redisDb);
      }
    }
    const redisDb = allocateRedisDb(used);
    const ports = await allocatePorts();
    const dbName = `__APP_SLUG__-${sanitize(arg, '_')}`.replace(/-/g, '_');
    const state = { branch: arg, dbName, redisDb, apiPort: ports.api, webPort: ports.web };
    fs.writeFileSync(path.join(wtPath, '.worktree.json'), JSON.stringify(state, null, 2) + '\n');
    console.log(`Created worktree at ${wtPath}`, state);
    return;
  }
  if (cmd === 'remove') {
    if (!arg) throw new Error('Usage: wt remove <prefix/slug>');
    const wtPath = path.join(root, WORKTREES_DIR, sanitize(arg, '-'));
    if (!fs.existsSync(wtPath)) throw new Error(`Worktree not found: ${wtPath}`);
    execFileSync('git', ['worktree', 'remove', wtPath], { cwd: root, stdio: 'inherit' });
    console.log(`Removed worktree ${wtPath} (database retained by default).`);
    return;
  }
  console.log('Usage: bun run wt {create <prefix/slug>|list|remove <prefix/slug>}');
}

if (require.main === module) {
  main().catch((err) => { console.error(`wt: ${err.message}`); process.exit(1); });
}
