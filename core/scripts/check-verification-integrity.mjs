#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync, lstatSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BANNED_MODIFIERS = ['skip', 'only', 'fixme', 'todo', 'fail', 'slow', 'skipIf', 'runIf'];

function stripComments(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

export function inspectTestContent(filePath, content) {
  const violations = [];
  const clean = stripComments(content);
  for (const mod of BANNED_MODIFIERS) {
    if (new RegExp(`\\b(test|it|describe)\\s*\\.\\s*${mod}\\b`).test(clean)) {
      violations.push(`${filePath}: forbidden .${mod} modifier`);
    }
  }
  if (/retries\s*:\s*(?!0\b)\d+/.test(clean)) {
    violations.push(`${filePath}: non-zero retries forbidden`);
  }
  if (/\bwaitForTimeout\s*\(/.test(clean)) {
    violations.push(`${filePath}: waitForTimeout sleep forbidden`);
  }
  return violations;
}

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const st = lstatSync(full);
    if (st.isSymbolicLink()) continue;
    if (st.isDirectory()) {
      if (['node_modules', '.next', 'dist', 'build', 'vendor'].includes(entry)) continue;
      walk(full, out);
    } else if (/\.(spec|test)\.(ts|js|mjs|tsx|jsx)$/.test(entry) || entry === 'playwright.config.ts') {
      out.push(full);
    }
  }
  return out;
}

if (process.argv.includes('--self-test')) {
  if (!inspectTestContent('x.spec.ts', "test.skip('a', () => {})").length) throw new Error('skip not caught');
  if (!inspectTestContent('x.spec.ts', 'retries: 1').length) throw new Error('retries not caught');
  console.log('check-verification-integrity.mjs --self-test passed.');
  process.exit(0);
}

const violations = [];
for (const dir of ['api/src', 'api/test', 'web/src', 'web/e2e', 'src', 'test']) {
  for (const file of walk(path.join(ROOT, dir))) {
    violations.push(...inspectTestContent(path.relative(ROOT, file), readFileSync(file, 'utf8')));
  }
}
if (violations.length) {
  console.error('Verification integrity check failed:');
  for (const v of violations) console.error(`  - ${v}`);
  process.exit(1);
}
console.log('Verification integrity check passed.');
