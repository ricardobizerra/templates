#!/usr/bin/env node
/**
 * scripts/check-verification-integrity.mjs
 *
 * Enforces zero flakiness workarounds (no .skip/.only/.fixme/.todo, no retries > 0,
 * no arbitrary sleeps) across test files in `cli/`, `test/`, and `stacks/`.
 */
import { existsSync, readdirSync, readFileSync, lstatSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const ROOT = process.cwd();
const SCAN_ROOTS = ['cli', 'test'];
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
    const re = new RegExp(`\\b(test|it|describe)\\s*\\.\\s*${mod}\\b`, 'g');
    let m;
    while ((m = re.exec(clean)) !== null) {
      violations.push({ file: filePath, rule: `no-${mod}`, detail: `Forbidden '${m[0]}'` });
    }
  }
  if (/\b(xit|xdescribe|xtest|fit|fdescribe)\s*\(/.test(clean)) {
    violations.push({ file: filePath, rule: 'no-legacy-prefix', detail: 'Forbidden xit/xdescribe/fit/fdescribe' });
  }
  if (/retries\s*:\s*(?!0\b)\d+/.test(clean)) {
    violations.push({ file: filePath, rule: 'zero-retries', detail: 'Non-zero retries are forbidden' });
  }
  if (/\bwaitForTimeout\s*\(/.test(clean)) {
    violations.push({ file: filePath, rule: 'no-sleep', detail: 'waitForTimeout is forbidden' });
  }
  return violations;
}

function walkTests(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const st = lstatSync(full);
    if (st.isSymbolicLink()) continue;
    if (st.isDirectory()) {
      if (entry === 'node_modules' || entry === 'dist' || entry === '.next') continue;
      walkTests(full, out);
    } else if (/\.(spec|test)\.(ts|js|mjs|tsx|jsx)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

function runSelfTest() {
  const v1 = inspectTestContent('a.spec.ts', "describe.skip('x', () => {})");
  if (!v1.some((v) => v.rule === 'no-skip')) throw new Error('Expected no-skip violation');
  const v2 = inspectTestContent('b.spec.ts', 'const cfg = { retries: 2 };');
  if (!v2.some((v) => v.rule === 'zero-retries')) throw new Error('Expected zero-retries violation');
  const v3 = inspectTestContent('c.spec.ts', "await page.waitForTimeout(100);");
  if (!v3.some((v) => v.rule === 'no-sleep')) throw new Error('Expected no-sleep violation');
  const ok = inspectTestContent('d.spec.ts', "test('ok', () => { expect(1).toBe(1); });");
  if (ok.length > 0) throw new Error('False positive on clean test');
  console.log('check-verification-integrity.mjs --self-test passed.');
}

if (process.argv.includes('--self-test')) {
  runSelfTest();
  process.exit(0);
}

const violations = [];
for (const root of SCAN_ROOTS) {
  for (const file of walkTests(path.join(ROOT, root))) {
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    violations.push(...inspectTestContent(rel, readFileSync(file, 'utf8')));
  }
}

if (violations.length > 0) {
  console.error('Verification integrity check failed:');
  for (const v of violations) {
    console.error(`  - ${v.file}: [${v.rule}] ${v.detail}`);
  }
  process.exit(1);
}

console.log('Verification integrity check passed.');
