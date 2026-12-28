#!/usr/bin/env node
// scripts/release-tag.mjs
// Creates an annotated Git tag and GitHub Release idempotently for lockstep SemVer versions.
// Zero external dependencies (Node 22 native fetch).

import { appendFileSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, '..');
const GITHUB_API_URL = 'https://api.github.com';

function getRootVersion() {
  const pkg = JSON.parse(readFileSync(resolve(ROOT_DIR, 'package.json'), 'utf8'));
  if (!pkg.version) throw new Error('Root package.json is missing "version".');
  return pkg.version;
}

async function githubRequest(endpoint, options = {}) {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPOSITORY;
  if (!token || !repo) throw new Error('GITHUB_TOKEN and GITHUB_REPOSITORY are required.');
  return fetch(`${GITHUB_API_URL}/repos/${repo}${endpoint}`, {
    method: options.method || 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': `${repo}-release-tag`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.headers || {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
}

function setOutput(name, value) {
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`, 'utf8');
  }
}

export function buildTagPayload(tag, targetSha, message, repo = 'app') {
  return {
    tag,
    message,
    object: targetSha,
    type: 'commit',
    tagger: {
      name: `${repo} Software Factory`,
      email: 'software-factory@users.noreply.github.com',
      date: new Date().toISOString(),
    },
  };
}

export function runSelfTest() {
  const p = buildTagPayload('v1.0.0', 'abc123', 'Release v1.0.0', 'owner/app');
  if (p.tag !== 'v1.0.0' || p.object !== 'abc123' || p.type !== 'commit') {
    throw new Error('release-tag self-test failed: invalid tag payload');
  }
  console.log('release-tag.mjs --self-test passed.');
}

async function main() {
  if (process.argv.includes('--self-test')) {
    runSelfTest();
    return;
  }
  const version = getRootVersion();
  const tag = `v${version}`;
  const refTag = process.env.REF_NAME?.trim() || '';
  if (refTag && refTag !== tag) {
    throw new Error(`Pushed tag "${refTag}" does not match package.json version "${tag}".`);
  }
  const targetSha = process.env.TARGET_SHA || process.env.GITHUB_SHA;
  if (!targetSha) throw new Error('TARGET_SHA or GITHUB_SHA is required.');

  let tagCreated = false;
  const tagCheck = await githubRequest(`/git/ref/tags/${tag}`);
  if (tagCheck.status === 404) {
    const prTitle = process.env.PR_TITLE?.trim() || '';
    const prBody = process.env.PR_BODY?.trim() || '';
    const msg = prTitle ? `${prTitle}\n\n${prBody}`.trim() : `Release ${tag}`;
    const objRes = await githubRequest('/git/tags', {
      method: 'POST',
      body: buildTagPayload(tag, targetSha, msg, process.env.GITHUB_REPOSITORY),
    });
    if (!objRes.ok) throw new Error(`Failed to create tag object (${objRes.status}): ${await objRes.text()}`);
    const obj = await objRes.json();
    const refRes = await githubRequest('/git/refs', {
      method: 'POST',
      body: { ref: `refs/tags/${tag}`, sha: obj.sha },
    });
    if (!refRes.ok) throw new Error(`Failed to create tag ref (${refRes.status}): ${await refRes.text()}`);
    tagCreated = true;
  } else if (tagCheck.status !== 200) {
    throw new Error(`Failed to check tag ${tag} (${tagCheck.status}): ${await tagCheck.text()}`);
  }

  setOutput('tag_created', tagCreated ? 'true' : 'false');
  setOutput('tag_name', tag);

  const relCheck = await githubRequest(`/releases/tags/${encodeURIComponent(tag)}`);
  if (relCheck.status === 200) {
    console.log(`GitHub Release for "${tag}" already exists.`);
    return;
  }
  if (relCheck.status !== 404) {
    throw new Error(`Failed to check release ${tag} (${relCheck.status}): ${await relCheck.text()}`);
  }

  const relRes = await githubRequest('/releases', {
    method: 'POST',
    body: {
      tag_name: tag,
      target_commitish: targetSha,
      name: process.env.PR_TITLE?.trim() || `[Release] ${tag}`,
      draft: false,
      prerelease: tag.includes('-'),
      generate_release_notes: true,
    },
  });
  if (!relRes.ok) throw new Error(`Failed to create release (${relRes.status}): ${await relRes.text()}`);
  const rel = await relRes.json();
  console.log(`Published GitHub Release for ${tag}: ${rel.html_url}`);
}

const isDirectRun = process.argv[1] && process.argv[1].endsWith('release-tag.mjs');
if (isDirectRun) {
  main().catch((err) => {
    console.error('Release Tag failed:', err.message);
    process.exit(1);
  });
}
