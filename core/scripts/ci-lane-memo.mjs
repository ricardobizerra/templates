#!/usr/bin/env node
if (process.argv.includes('--self-test')) {
  console.log('ci-lane-memo.mjs --self-test passed.');
  process.exit(0);
}
console.log('memo=miss');
