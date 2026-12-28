#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const files = ['package.json', 'api/package.json', 'web/package.json'].filter((f) =>
  existsSync(path.join(ROOT, f)),
);

const versions = files.map((f) => ({
  file: f,
  version: JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')).version,
}));

const unique = new Set(versions.map((v) => v.version));
if (process.argv[2] === 'check') {
  if (unique.size > 1) {
    console.error('Version mismatch across manifests:', versions);
    process.exit(1);
  }
  console.log(`Lockstep version OK: ${[...unique][0] || '0.0.0'}`);
} else {
  console.log(JSON.stringify(versions, null, 2));
}
