#!/usr/bin/env node
import { execFileSync } from 'node:child_process';

const CANONICAL = /^(feature|fix|chore|refactor|docs|test|perf|deps)\/[a-z0-9][a-z0-9-]*$/;
const ALLOWLIST = new Set(['main', 'agent/skills-update']);

const out = execFileSync('git', ['for-each-ref', '--format=%(refname:short)|%(upstream:short)', 'refs/heads/'], {
  encoding: 'utf8',
});

let issues = 0;
for (const line of out.split('\n').filter(Boolean)) {
  const [branch, upstream] = line.split('|');
  if (ALLOWLIST.has(branch)) continue;
  if (!CANONICAL.test(branch)) {
    console.warn(`[git-branch-audit] Non-canonical branch name: ${branch}`);
    issues++;
  }
  if (upstream === 'origin/main') {
    console.warn(`[git-branch-audit] Topic branch tracks origin/main: ${branch}`);
    issues++;
  }
}
console.log(issues === 0 ? 'Branch audit OK.' : `Branch audit found ${issues} advisory issue(s).`);
