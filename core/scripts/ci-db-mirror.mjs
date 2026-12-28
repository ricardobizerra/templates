#!/usr/bin/env node
/**
 * scripts/ci-db-mirror.mjs
 *
 * Parses postgres/redis image tags from docker-compose.yml and generates GHCR-first
 * mirror coordinates and Docker Compose override YAML.
 * Zero external dependencies (Node 22 ESM).
 */
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';

export const OCI_IMAGE_RE = /^[a-zA-Z0-9._/:@-]+$/;

export function parseComposeDbImages(composeContent) {
  if (typeof composeContent !== 'string') return { postgres: 'postgres:17-alpine', redis: 'redis:7-alpine' };
  const dbImages = {};
  let inServices = false;
  let current = null;
  let servicesIndent = -1;
  let currentIndent = -1;
  for (const raw of composeContent.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '');
    if (!line.trim()) continue;
    const indent = raw.search(/\S/);
    if (!inServices) {
      if (/^\s*services:\s*$/.test(line)) { inServices = true; servicesIndent = indent; }
      continue;
    }
    if (indent <= servicesIndent && /^\s*[a-zA-Z0-9_-]+:/.test(line)) { inServices = false; current = null; continue; }
    if (current === null || indent <= currentIndent) {
      const m = line.match(/^\s*([a-zA-Z0-9_-]+):\s*$/);
      if (m && indent > servicesIndent) { current = m[1]; currentIndent = indent; continue; }
    }
    if (current) {
      const im = line.match(/^\s*image:\s*['"]?([^'"\s]+)['"]?\s*$/);
      if (im && indent > currentIndent) dbImages[current] = im[1];
    }
  }
  return { postgres: dbImages.postgres || 'postgres:17-alpine', redis: dbImages.redis || 'redis:7-alpine' };
}

export function normalizeImage(imageName, owner = '__GITHUB_OWNER__', slug = '__APP_SLUG__') {
  const cleanOwner = (owner || 'app').toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const cleanSlug = (slug || 'app').toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const lastColon = imageName.lastIndexOf(':');
  let base = imageName;
  let tag = 'latest';
  if (lastColon !== -1 && !imageName.slice(lastColon).includes('/')) {
    base = imageName.slice(0, lastColon);
    tag = imageName.slice(lastColon + 1);
  }
  const shortName = base.split('/').pop();
  return { upstream: imageName, shortName, tag, mirror: `ghcr.io/${cleanOwner}/${cleanSlug}-${shortName}:${tag}` };
}

export function generateOverrideYaml({ postgresImage, redisImage }) {
  return ['services:', '  postgres:', `    image: ${postgresImage}`, '  redis:', `    image: ${redisImage}`, ''].join('\n');
}

export function runSelfTest() {
  const assert = (c, m) => { if (!c) throw new Error(`ci-db-mirror self-test failed: ${m}`); };
  const parsed = parseComposeDbImages('services:\n  postgres:\n    image: postgres:17-alpine\n  redis:\n    image: "redis:7.4-alpine"\n');
  assert(parsed.postgres === 'postgres:17-alpine' && parsed.redis === 'redis:7.4-alpine', 'compose parse');
  const norm = normalizeImage('postgres:17-alpine', 'MyOrg', 'my-app');
  assert(norm.mirror === 'ghcr.io/myorg/my-app-postgres:17-alpine', 'mirror URL normalization');
  assert(OCI_IMAGE_RE.test(norm.mirror) && !OCI_IMAGE_RE.test('bad;cmd'), 'OCI image regex');
  const yaml = generateOverrideYaml({ postgresImage: norm.mirror, redisImage: 'redis:7-alpine' });
  assert(yaml.includes(`image: ${norm.mirror}`), 'override YAML');
  console.log('ci-db-mirror.mjs --self-test passed.');
}

const isDirectRun = process.argv[1] && process.argv[1].endsWith('ci-db-mirror.mjs');
if (isDirectRun) {
  if (process.argv.includes('--self-test')) {
    runSelfTest();
  } else {
    const compose = readFileSync('docker-compose.yml', 'utf8');
    const { postgres, redis } = parseComposeDbImages(compose);
    const pg = normalizeImage(postgres, process.env.GITHUB_REPOSITORY_OWNER || '__GITHUB_OWNER__');
    const rd = normalizeImage(redis, process.env.GITHUB_REPOSITORY_OWNER || '__GITHUB_OWNER__');
    if (process.argv[2] === 'write-override') {
      const out = process.argv[3] || '/tmp/docker-compose.ci-db.yml';
      writeFileSync(out, generateOverrideYaml({ postgresImage: pg.upstream, redisImage: rd.upstream }), 'utf8');
    }
    if (process.env.GITHUB_OUTPUT) {
      appendFileSync(process.env.GITHUB_OUTPUT, `pg_image=${pg.mirror}\npg_upstream=${pg.upstream}\nredis_image=${rd.mirror}\nredis_upstream=${rd.upstream}\n`);
    }
    console.log(JSON.stringify({ pg, rd }));
  }
}
