#!/usr/bin/env node
// scripts/linear-sync.mjs
// Synchronizes automated dependency/skills PRs and merged PRs with Linear.
// Zero external dependencies (uses native fetch in Node 22).

const LINEAR_API_URL = 'https://api.linear.app/graphql';
const ISSUE_PREFIX = (process.env.LINEAR_ISSUE_PREFIX || 'APP').toUpperCase();
const USER_AGENT = process.env.GITHUB_REPOSITORY
  ? `${process.env.GITHUB_REPOSITORY}-software-factory`
  : 'template-software-factory';

const config = {
  teamId: process.env.LINEAR_TEAM_ID || '',
  projectId: process.env.LINEAR_PROJECT_ID || '',
  assigneeId: process.env.LINEAR_ASSIGNEE_ID || '',
  inReviewStateId: process.env.LINEAR_IN_REVIEW_STATE_ID || '',
  doneStateId: process.env.LINEAR_DONE_STATE_ID || '',
  canceledStateId: process.env.LINEAR_CANCELED_STATE_ID || '',
  labelDependenciesId: process.env.LINEAR_LABEL_DEPS_ID || '',
  labelSecurityId: process.env.LINEAR_LABEL_SECURITY_ID || '',
};

async function linearRequest(query, variables = {}) {
  const apiKey = process.env.LINEAR_API_KEY;
  if (!apiKey) throw new Error('LINEAR_API_KEY environment variable is required');

  const response = await fetch(LINEAR_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: apiKey },
    body: JSON.stringify({ query, variables }),
  });
  if (!response.ok) {
    throw new Error(`Linear API HTTP error ${response.status}: ${await response.text()}`);
  }
  const json = await response.json();
  if (json.errors?.length) {
    throw new Error(`Linear GraphQL error: ${JSON.stringify(json.errors)}`);
  }
  return json.data;
}

async function updateGitHubPR(prNumber, newBody) {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPOSITORY;
  if (!token || !repo) return;

  const response = await fetch(`https://api.github.com/repos/${repo}/pulls/${prNumber}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github.v3+json',
      'Content-Type': 'application/json',
      'User-Agent': USER_AGENT,
    },
    body: JSON.stringify({ body: newBody }),
  });
  if (!response.ok) {
    throw new Error(`GitHub API HTTP error ${response.status}: ${await response.text()}`);
  }
  console.log(`Updated GitHub PR #${prNumber} with Linear reference.`);
}

export function extractIssueMarker(prBody, prefix = ISSUE_PREFIX) {
  const re = new RegExp(`<!--\\s*linear-issue-id:\\s*(${prefix}-\\d+)\\s*-->`, 'i');
  const match = (prBody || '').match(re);
  return match ? match[1].toUpperCase() : null;
}

export function extractIssuesFromReleasePRBody(prBody, prefix = ISSUE_PREFIX) {
  const matches = new Set();
  const re = new RegExp(`\\b(?:closes|fixes|resolves)\\s+(${prefix}-\\d+)\\b`, 'gi');
  for (const match of (prBody || '').matchAll(re)) {
    matches.add(match[1].toUpperCase());
  }
  return [...matches];
}

export function extractIssuesFromCommitMessages(messages, prefix = ISSUE_PREFIX) {
  const matches = new Set();
  const groupRe = new RegExp(`\\(([^)]*\\b${prefix}-\\d+\\b[^)]*)\\)`, 'gi');
  const idRe = new RegExp(`\\b(${prefix}-\\d+)\\b`, 'gi');
  for (const msg of messages || []) {
    for (const group of String(msg).matchAll(groupRe)) {
      for (const id of group[1].matchAll(idRe)) {
        matches.add(id[1].toUpperCase());
      }
    }
  }
  return [...matches];
}

export function collectReleaseIssueIds(prBody, commitMessages, prefix = ISSUE_PREFIX) {
  const all = new Set([
    ...extractIssuesFromReleasePRBody(prBody, prefix),
    ...extractIssuesFromCommitMessages(commitMessages, prefix),
  ]);
  const offset = prefix.length + 1;
  return [...all].sort((a, b) => Number(a.slice(offset)) - Number(b.slice(offset)));
}

export function isParentReadyForDone(children, newlyCompletedIds) {
  const nonCanceled = (children || []).filter(
    (child) => child?.state?.type !== 'canceled' && child?.state?.type !== 'duplicate',
  );
  if (nonCanceled.length === 0) return false;
  return nonCanceled.every(
    (child) => child?.state?.type === 'completed' || newlyCompletedIds.has(child.id),
  );
}

async function handleOpenedOrReopened() {
  if (!config.teamId || !config.inReviewStateId) {
    console.warn('LINEAR_TEAM_ID or LINEAR_IN_REVIEW_STATE_ID not set; skipping issue creation.');
    return;
  }
  const prNumber = process.env.PR_NUMBER;
  const prTitle = process.env.PR_TITLE || `Dependency update PR #${prNumber}`;
  const prBody = process.env.PR_BODY || '';
  const prBranch = process.env.PR_BRANCH || process.env.PR_HEAD_REF || '';
  const prUrl = process.env.PR_URL || '';

  const existingMarker = extractIssueMarker(prBody);
  if (existingMarker) {
    console.log(`PR #${prNumber} is already linked to ${existingMarker}. Skipping.`);
    return;
  }

  const searchResult = await linearRequest(
    `query SearchIssues($filter: IssueFilter) { issues(filter: $filter, first: 10) { nodes { id identifier title description } } }`,
    {
      filter: {
        team: { id: { eq: config.teamId } },
        ...(config.projectId ? { project: { id: { eq: config.projectId } } } : {}),
        or: [
          { title: { eq: prTitle } },
          ...(prBranch ? [{ description: { containsIgnoreCase: prBranch } }] : []),
        ],
      },
    },
  );
  const existing = searchResult?.issues?.nodes?.find(
    (n) => n.title === prTitle || (prBranch && n.description?.includes(prBranch)),
  );

  let identifier;
  if (existing) {
    identifier = existing.identifier;
  } else {
    const isSecurity = /security|vulnerability/i.test(`${prTitle} ${prBranch}`);
    const labelIds = [];
    if (config.labelDependenciesId) labelIds.push(config.labelDependenciesId);
    if (isSecurity && config.labelSecurityId) labelIds.push(config.labelSecurityId);

    const input = {
      title: prTitle,
      description: ['## Branch', `\`${prBranch}\``, '', '## Context', 'Automated update from software factory.', `Pull Request: ${prUrl}`].join('\n'),
      teamId: config.teamId,
      stateId: config.inReviewStateId,
      ...(config.projectId ? { projectId: config.projectId } : {}),
      ...(config.assigneeId ? { assigneeId: config.assigneeId } : {}),
      ...(labelIds.length ? { labelIds } : {}),
    };

    const createResult = await linearRequest(
      `mutation CreateIssue($input: IssueCreateInput!) { issueCreate(input: $input) { success issue { id identifier url } } }`,
      { input },
    );
    if (!createResult?.issueCreate?.success) throw new Error('Failed to create Linear issue');
    identifier = createResult.issueCreate.issue.identifier;
    console.log(`Created Linear issue ${identifier}: ${createResult.issueCreate.issue.url}`);
  }

  await updateGitHubPR(prNumber, `Closes ${identifier}\n\n<!-- linear-issue-id: ${identifier} -->\n\n${prBody}`);
}

async function handleClosedUnmerged() {
  if (!config.canceledStateId) {
    console.warn('LINEAR_CANCELED_STATE_ID not set; skipping cancel transition.');
    return;
  }
  const prNumber = process.env.PR_NUMBER;
  const identifier = extractIssueMarker(process.env.PR_BODY || '');
  if (!identifier) return;

  const issueResult = await linearRequest(
    `query GetIssue($id: String!) { issue(id: $id) { id identifier state { id name } } }`,
    { id: identifier },
  );
  const issue = issueResult?.issue;
  if (!issue) return;

  await linearRequest(
    `mutation CancelIssue($id: String!, $input: IssueUpdateInput!) { issueUpdate(id: $id, input: $input) { success } }`,
    { id: issue.id, input: { stateId: config.canceledStateId } },
  );
  await linearRequest(
    `mutation AddComment($input: CommentCreateInput!) { commentCreate(input: $input) { success } }`,
    { input: { issueId: issue.id, body: `Pull request ${process.env.PR_URL || `#${prNumber}`} closed without merging. Moving to Canceled.` } },
  );
}

async function fetchPullRequestCommitMessages(prNumber) {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPOSITORY;
  if (!token || !repo || !prNumber) return [];

  const messages = [];
  for (let page = 1; page <= 10; page += 1) {
    const res = await fetch(`https://api.github.com/repos/${repo}/pulls/${prNumber}/commits?per_page=100&page=${page}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github.v3+json', 'User-Agent': USER_AGENT },
    });
    if (!res.ok) throw new Error(`GitHub API HTTP error ${res.status} fetching PR commits`);
    const commits = await res.json();
    if (!Array.isArray(commits) || commits.length === 0) break;
    for (const c of commits) if (c?.commit?.message) messages.push(c.commit.message);
    if (commits.length < 100) break;
  }
  return messages;
}

async function handleMerged() {
  if (!config.doneStateId) {
    console.warn('LINEAR_DONE_STATE_ID not set; skipping Done transition.');
    return;
  }
  const prNumber = process.env.PR_NUMBER;
  const issueIds = collectReleaseIssueIds(process.env.PR_BODY || '', await fetchPullRequestCommitMessages(prNumber));
  if (issueIds.length === 0) return;

  const issueQuery = `query GetIssue($id: String!) { issue(id: $id) { id identifier state { id type name } parent { id identifier state { id type name } children(first: 100) { nodes { id identifier state { id type name } } } } } }`;
  const updateMutation = `mutation CompleteIssue($id: String!, $input: IssueUpdateInput!) { issueUpdate(id: $id, input: $input) { success } }`;
  const newlyCompleted = new Set();
  const parents = new Map();

  for (const identifier of issueIds) {
    const res = await linearRequest(issueQuery, { id: identifier });
    const issue = res?.issue;
    if (!issue) continue;
    if (issue.state?.type !== 'completed' && issue.state?.type !== 'canceled') {
      await linearRequest(updateMutation, { id: issue.id, input: { stateId: config.doneStateId } });
      newlyCompleted.add(issue.id);
    }
    if (issue.parent && !parents.has(issue.parent.id)) parents.set(issue.parent.id, issue.parent);
  }

  for (const parent of parents.values()) {
    if (parent.state?.type === 'completed' || parent.state?.type === 'canceled') continue;
    if (isParentReadyForDone(parent.children?.nodes || [], newlyCompleted)) {
      await linearRequest(updateMutation, { id: parent.id, input: { stateId: config.doneStateId } });
    }
  }
}

export function runSelfTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`linear-sync self-test failed: ${msg}`);
  };
  const body = '## References\n- Closes APP-134\n- fixes app-137\n- Refs APP-999\n<!-- linear-issue-id: APP-134 -->\n';
  const commits = ["Merge branch 'fix/x' (APP-128, APP-129)", 'chore(release): v0.2.0'];
  assert(extractIssueMarker(body, 'APP') === 'APP-134', 'marker extraction');
  assert(JSON.stringify(extractIssuesFromReleasePRBody(body, 'APP')) === JSON.stringify(['APP-134', 'APP-137']), 'body closes/fixes');
  assert(JSON.stringify(collectReleaseIssueIds(body, commits, 'APP')) === JSON.stringify(['APP-128', 'APP-129', 'APP-134', 'APP-137']), 'sorted dedupe');
  const children = [
    { id: 'c1', state: { type: 'completed' } },
    { id: 'c2', state: { type: 'started' } },
    { id: 'c3', state: { type: 'canceled' } },
  ];
  assert(!isParentReadyForDone(children, new Set()), 'parent waits for started child');
  assert(isParentReadyForDone(children, new Set(['c2'])), 'parent closes when child completes');
  console.log('linear-sync.mjs --self-test passed.');
}

async function main() {
  if (process.argv.includes('--self-test')) {
    runSelfTest();
    return;
  }
  if (!process.env.LINEAR_API_KEY) {
    console.log('[linear-sync] LINEAR_API_KEY not set; skipping.');
    return;
  }
  const action = process.env.PR_ACTION;
  const isMerged = process.env.PR_MERGED === 'true';
  const baseRef = process.env.PR_BASE_REF || '';
  const headRef = process.env.PR_HEAD_REF || '';
  const isReleasePr = /^v\d+\.\d+\.\d+/.test(headRef) || headRef.startsWith('chore/release-');

  if (baseRef === 'main' && !isReleasePr && action === 'closed' && isMerged) {
    await handleMerged();
  } else if (action === 'opened' || action === 'reopened') {
    await handleOpenedOrReopened();
  } else if (action === 'closed' && !isMerged) {
    await handleClosedUnmerged();
  }
}

const isDirectRun = process.argv[1] && process.argv[1].endsWith('linear-sync.mjs');
if (isDirectRun) {
  main().catch((err) => {
    console.error('Fatal error in linear-sync.mjs:', err);
    process.exit(1);
  });
}
