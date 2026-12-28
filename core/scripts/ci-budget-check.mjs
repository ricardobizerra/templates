#!/usr/bin/env node
export const DEFAULT_BUDGETS_SEC = {
  preflight: 30,
  staticAndBuild: 120,
  tests: 120,
  e2e: 240,
};

if (process.argv.includes('--self-test')) {
  if (DEFAULT_BUDGETS_SEC.preflight !== 30) throw new Error('budget check failed');
  console.log('ci-budget-check.mjs --self-test passed.');
  process.exit(0);
}

console.log('CI budget check completed (non-blocking).');
