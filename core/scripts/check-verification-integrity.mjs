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

const PROTECTED_SKILLS = new Set([
  'verify',
  'code-review',
  'testing',
  'pr',
  'git-branching',
  'conventional-commits',
]);

export function isProtectedPath(filePath) {
  if (!filePath || typeof filePath !== 'string') return false;
  const norm = filePath.replace(/\\/g, '/').replace(/^\.\//, '');
  if (['REVIEW.md', 'CODING_STANDARDS.md', 'AGENTS.md', 'docker-compose.yml', 'package.json'].includes(norm)) return true;
  if (norm.startsWith('.github/') || norm.startsWith('.githooks/')) return true;
  if (/^scripts\/(ci|check)-[^/]+\.(sh|mjs|py)$/.test(norm)) return true;
  const skillMatch = norm.match(/^\.agents\/skills\/([^/]+)\//);
  if (skillMatch && PROTECTED_SKILLS.has(skillMatch[1])) return true;
  return false;
}

const isDirectRun = process.argv[1] && process.argv[1].endsWith('check-verification-integrity.mjs');
if (isDirectRun) {
  if (process.argv.includes('--self-test')) {
    if (!inspectTestContent('x.spec.ts', "test.skip('a', () => {})").length) throw new Error('skip not caught');
    if (!inspectTestContent('x.spec.ts', 'retries: 1').length) throw new Error('retries not caught');
    if (!isProtectedPath('.github/workflows/ci.yml')) throw new Error('protected path not caught');
    if (isProtectedPath('.agents/skills/demo/SKILL.md')) throw new Error('unprotected skill falsely flagged');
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
}
