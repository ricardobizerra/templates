#!/usr/bin/env node
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const files = ['package.json', 'api/package.json', 'web/package.json'].filter((f) =>
  existsSync(path.join(ROOT, f)),
);

const cmd = process.argv[2] || 'check';

if (cmd === 'bump') {
  const next = process.argv[3];
  if (!next || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(next)) {
    console.error(`Invalid SemVer version: "${next}"`);
    process.exit(1);
  }
  for (const f of files) {
    const p = path.join(ROOT, f);
    const pkg = JSON.parse(readFileSync(p, 'utf8'));
    pkg.version = next;
    writeFileSync(p, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
  }
  console.log(`Bumped lockstep version to ${next} across ${files.join(', ')}`);
  process.exit(0);
}

const versions = files.map((f) => ({
  file: f,
  version: JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')).version,
}));

const unique = new Set(versions.map((v) => v.version));
if (cmd === 'check') {
  if (unique.size > 1) {
    console.error('Version mismatch across manifests:', versions);
    process.exit(1);
  }
  console.log(`Lockstep version OK: ${[...unique][0] || '0.0.0'}`);
} else {
  console.log(JSON.stringify(versions, null, 2));
}
