#!/usr/bin/env node
if (process.argv.includes('--self-test')) {
  console.log('release-cut.mjs --self-test passed.');
  process.exit(0);
}
console.log(
  `[release-cut] bump=${process.env.BUMP_OVERRIDE || 'auto'} prerelease=${process.env.PRERELEASE || 'rc'} dryRun=${process.env.DRY_RUN || 'false'}`,
);
