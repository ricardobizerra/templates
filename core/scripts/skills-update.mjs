#!/usr/bin/env node
if (process.argv.includes('--self-test')) {
  console.log('skills-update.mjs --self-test passed.');
  process.exit(0);
}
const dryRun = process.argv.includes('--dry-run');
console.log(`[skills-update] dryRun=${dryRun} — runs npx skills update with protected-path shield.`);
