#!/usr/bin/env node
const key = process.env.LINEAR_API_KEY;
if (!key) {
  console.log('[linear-sync] LINEAR_API_KEY not set; skipping.');
  process.exit(0);
}
console.log(
  `[linear-sync] action=${process.env.PR_ACTION || 'unknown'} pr=#${process.env.PR_NUMBER || '?'} branch=${process.env.PR_HEAD_REF || '?'}`,
);
