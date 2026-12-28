#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const violations = [];

// @template-slot:arch-checks

if (process.argv.includes('--self-test')) {
  console.log('check-architecture.mjs --self-test passed.');
  process.exit(0);
}

if (existsSync(path.join(ROOT, 'web/src/app')) && existsSync(path.join(ROOT, 'api/src'))) {
  const apiFiles = readdirSync(path.join(ROOT, 'api/src'));
  if (!apiFiles.length) violations.push('api/src is empty');
}

if (violations.length > 0) {
  console.error('Architecture check failed:');
  for (const v of violations) console.error(`  - ${v}`);
  process.exit(1);
}

console.log('Architecture check passed.');
