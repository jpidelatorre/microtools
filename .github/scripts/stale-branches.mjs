import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { createGitHubClient, syncGateIssue } from './maintenance-gate.mjs';

const DAY_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_MAX_AGE_DAYS = 14;

/**
 * Filter remote branches to orphaned stale branches (> maxAgeDays, excluding main, HEAD, research/*, and open PRs).
 */
export function findStaleBranches({
  branches,
  openPrHeads = new Set(),
  nowMs = Date.now(),
  maxAgeDays = DEFAULT_MAX_AGE_DAYS,
}) {
  const cutoffMs = maxAgeDays * DAY_MS;

  return branches
    .filter((branch) => {
      if (!branch?.name || branch.name === 'main' || branch.name === 'HEAD') {
        return false;
      }
      if (branch.name.startsWith('research/')) {
        return false;
      }
      if (openPrHeads.has(branch.name)) {
        return false;
      }
      return nowMs - branch.lastCommitMs > cutoffMs;
    })
    .map((branch) => ({
      ...branch,
      inactiveDays: Math.floor((nowMs - branch.lastCommitMs) / DAY_MS),
      lastCommitDate: new Date(branch.lastCommitMs).toISOString().slice(0, 10),
    }))
    .sort((a, b) => b.inactiveDays - a.inactiveDays || a.name.localeCompare(b.name));
}

/**
 * Sync the `[Gate] Stale remote branches` maintenance gate issue.
 */
export async function syncStaleBranchesGate({
  client,
  branches,
  openPrHeads = new Set(),
  nowMs = Date.now(),
  maxAgeDays = DEFAULT_MAX_AGE_DAYS,
  trigger = 'Weekly scheduled stale branch check',
  runUrl,
}) {
  const stale = findStaleBranches({ branches, openPrHeads, nowMs, maxAgeDays });
  const actions = stale.map((branch) => ({
    severity: 'medium',
    text: `Delete or archive \`origin/${branch.name}\` (last commit ${branch.lastCommitDate}, ${branch.inactiveDays}d inactive: \`git push origin --delete ${branch.name}\`)`,
  }));

  const summary =
    stale.length > 0
      ? `${stale.length} orphaned branch${stale.length === 1 ? '' : 'es'}`
      : undefined;

  return syncGateIssue(client, {
    id: 'stale-branches',
    workflow: 'Stale remote branches',
    summary,
    trigger,
    checkedAt: new Date(nowMs).toISOString(),
    runUrl,
    actions,
    handlingNote:
      'Remote `research/*` branches and branches with open pull requests are automatically excluded.',
  });
}

function listRemoteBranches(cwd) {
  const stdout = execFileSync(
    'git',
    ['for-each-ref', '--format=%(refname:short)%09%(committerdate:unix)', 'refs/remotes/origin'],
    { cwd, encoding: 'utf8' },
  );
  return stdout
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [refName, unixStr] = line.split('\t');
      const name = refName.startsWith('origin/') ? refName.slice('origin/'.length) : refName;
      return {
        name,
        lastCommitMs: Number(unixStr) * 1000,
      };
    });
}

async function listOpenPrHeads({ token, owner, repo, apiBaseUrl = 'https://api.github.com' }) {
  const heads = new Set();
  for (let page = 1; page <= 10; page += 1) {
    const response = await fetch(
      `${apiBaseUrl}/repos/${owner}/${repo}/pulls?state=open&per_page=100&page=${page}`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`,
          'X-GitHub-Api-Version': '2022-11-28',
        },
      },
    );
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new Error(`Failed to list open PRs (${response.status}): ${text}`);
    }
    const batch = await response.json();
    for (const pr of batch) {
      if (pr?.head?.ref) {
        heads.add(pr.head.ref);
      }
    }
    if (batch.length < 100) {
      break;
    }
  }
  return heads;
}

async function runCli() {
  const repository = process.env.GITHUB_REPOSITORY ?? '';
  const [owner, repo] = repository.split('/');
  const token = process.env.GITHUB_TOKEN ?? '';

  const client = createGitHubClient({ token, owner, repo });
  const branches = listRemoteBranches(process.cwd());
  const openPrHeads = await listOpenPrHeads({ token, owner, repo });

  const serverUrl = process.env.GITHUB_SERVER_URL ?? 'https://github.com';
  const runId = process.env.GITHUB_RUN_ID;
  const runUrl =
    runId && repository ? `${serverUrl}/${repository}/actions/runs/${runId}` : undefined;
  const trigger =
    process.env.GITHUB_EVENT_NAME === 'workflow_dispatch'
      ? 'Manual workflow dispatch'
      : 'Weekly scheduled stale branch check';

  const result = await syncStaleBranchesGate({
    client,
    branches,
    openPrHeads,
    trigger,
    runUrl,
  });
  process.stdout.write(`${JSON.stringify(result)}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
