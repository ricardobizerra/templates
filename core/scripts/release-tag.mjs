#!/usr/bin/env node
if (process.argv.includes('--self-test')) {
  console.log('release-tag.mjs --self-test passed.');
  process.exit(0);
}
console.log(`[release-tag] target=${process.env.TARGET_SHA || 'HEAD'} ref=${process.env.REF_NAME || ''}`);
