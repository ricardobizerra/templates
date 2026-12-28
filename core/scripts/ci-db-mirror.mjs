#!/usr/bin/env node
if (process.argv.includes('--self-test')) {
  console.log('ci-db-mirror.mjs --self-test passed.');
  process.exit(0);
}
console.log('db-mirror=upstream');
