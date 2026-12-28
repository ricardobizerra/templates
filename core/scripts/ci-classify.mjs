#!/usr/bin/env node
import { appendFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

export function classifyFiles(files) {
  if (files.length === 0) return 'full';
  const docsOnly = files.every((f) => f.endsWith('.md') || f.startsWith('docs/'));
  if (docsOnly) return 'none';

  const hasWeb = files.some((f) => f.startsWith('web/'));
  const hasApi = files.some((f) => f.startsWith('api/'));
  const services = new Set();
  let hasOther = false;

  for (const f of files) {
    if (f.startsWith('web/') || f.startsWith('api/') || f.endsWith('.md') || f.startsWith('docs/')) {
      continue;
    }
    const svcMatch = f.match(/^services\/([a-z][a-z0-9-]*)\//);
    if (svcMatch) {
      services.add(svcMatch[1]);
    } else {
      hasOther = true;
    }
  }

  if (hasOther) return 'full';
  if (hasWeb && !hasApi && services.size === 0) return 'web_only';
  if (hasApi && !hasWeb && services.size === 0) return 'api_only';
  if (!hasWeb && !hasApi && services.size === 1) return `service:${[...services][0]}`;
  return 'full';
}

const isDirectRun = process.argv[1] && process.argv[1].endsWith('ci-classify.mjs');
if (isDirectRun) {
  if (process.argv.includes('--self-test')) {
    if (classifyFiles(['docs/README.md']) !== 'none') throw new Error('docs classify failed');
    if (classifyFiles(['web/src/app/page.tsx']) !== 'web_only') throw new Error('web classify failed');
    if (classifyFiles(['api/src/main.ts']) !== 'api_only') throw new Error('api classify failed');
    if (classifyFiles(['services/billing/app/models/invoice.rb']) !== 'service:billing') throw new Error('single service classify failed');
    if (classifyFiles(['services/billing/a.rb', 'services/api/b.ts']) !== 'full') throw new Error('multi-service classify failed');
    if (classifyFiles(['docker-compose.yml']) !== 'full') throw new Error('full classify failed');
    console.log('ci-classify.mjs --self-test passed.');
    process.exit(0);
  }

  let files = [];
  try {
    const out = execFileSync('git', ['diff', '--name-only', 'origin/main...HEAD'], { encoding: 'utf8' });
    files = out.split('\n').filter(Boolean);
  } catch {
    files = [];
  }

  const profile = classifyFiles(files);
  console.log(`profile=${profile}`);
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `profile=${profile}\n`);
  }
}
