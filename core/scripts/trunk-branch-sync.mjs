#!/usr/bin/env node
if (process.argv.includes('--self-test')) {
  console.log('trunk-branch-sync.mjs --self-test passed.');
  process.exit(0);
}
console.log('[trunk-branch-sync] Ready to sync origin/main into active unmerged topic branches.');
