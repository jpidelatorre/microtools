import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const GATE_LABELS = ['needs-human', 'maintenance'];

const SEVERITY_RANK = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  info: 4,
};

/**
 * Return the hidden HTML comment marker used to deduplicate a gate issue by ID.
 */
export function getGateMarker(id) {
  if (!id || typeof id !== 'string') {
    throw new Error('Gate id is required.');
  }
  return `<!-- maintenance-gate:${id} -->`;
}

/**
 * Format a gate issue title using the `[Gate] <workflow>: <short summary>` convention.
 */
export function formatGateTitle({ title, workflow, summary } = {}) {
  if (title) {
    if (title.startsWith('[Gate] ')) {
      return title;
    }
    return workflow ? `[Gate] ${workflow}: ${title}` : `[Gate] ${title}`;
  }

  if (!workflow) {
    throw new Error('Either title or workflow is required to format a gate title.');
  }

  return summary ? `[Gate] ${workflow}: ${summary}` : `[Gate] ${workflow}`;
}

/**
 * Sort proposed actions from highest to lowest severity, preserving relative order.
 */
export function sortActionsBySeverity(actions = []) {
  return [...actions].sort((a, b) => {
    const rankA =
      typeof a === 'object' && a?.severity ? (SEVERITY_RANK[a.severity.toLowerCase()] ?? 5) : 5;
    const rankB =
      typeof b === 'object' && b?.severity ? (SEVERITY_RANK[b.severity.toLowerCase()] ?? 5) : 5;
    return rankA - rankB;
  });
}

function formatActionItem(action) {
  if (typeof action === 'string') {
    return action.startsWith('- [ ] ') ? action : `- [ ] ${action}`;
  }
  const text = action?.text ?? '';
  if (text.startsWith('- [ ] ')) {
    return text;
  }
  return action?.severity
    ? `- [ ] **[${action.severity.toLowerCase()}]** ${text}`
    : `- [ ] ${text}`;
}

/**
 * Build the standardized #109 gate issue body.
 */
export function buildGateBody({
  id,
  trigger = 'Scheduled maintenance workflow',
  checkedAt = new Date().toISOString(),
  runUrl,
  prUrl,
  summary,
  actions = [],
  handlingNote,
} = {}) {
  const marker = getGateMarker(id);
  const summaryLines = [`- **Trigger:** ${trigger}`, `- **Last checked:** ${checkedAt}`];
  if (runUrl) {
    summaryLines.push(`- **Workflow run:** ${runUrl}`);
  }
  if (prUrl) {
    summaryLines.push(`- **Pull request:** ${prUrl}`);
  }
  if (summary) {
    summaryLines.push('', summary);
  }

  const orderedActions = sortActionsBySeverity(actions).map(formatActionItem);
  const actionsBlock =
    orderedActions.length > 0 ? orderedActions.join('\n') : '_No actions required._';

  const handlingLines = [
    '- After resolving the items above, close this issue as `completed` (or let the next scheduled run auto-close it once cleared).',
    '- To dismiss this snapshot without acting, close as `not_planned`.',
  ];
  if (handlingNote) {
    handlingLines.push(`- ${handlingNote}`);
  }

  return [
    marker,
    '',
    '## Summary',
    '',
    ...summaryLines,
    '',
    '## Proposed Actions',
    '',
    actionsBlock,
    '',
    '## Handling',
    '',
    ...handlingLines,
    '',
  ].join('\n');
}

export async function findOpenGateIssue(client, id) {
  const marker = getGateMarker(id);
  const issues = await client.listOpenIssues();
  return (
    issues.find((issue) => typeof issue.body === 'string' && issue.body.includes(marker)) ?? null
  );
}

/**
 * Create, update in-place, or auto-close a maintenance gate issue per the #109 contract.
 */
export async function syncGateIssue(client, options) {
  const { id, title, workflow, summary, actions = [], autoClose = true } = options;

  const existing = await findOpenGateIssue(client, id);

  if (actions.length === 0) {
    if (!existing || !autoClose) {
      return { action: 'noop', issueNumber: existing?.number ?? null };
    }
    await client.createComment(existing.number, 'Condition cleared');
    await client.updateIssue(existing.number, {
      state: 'closed',
      state_reason: 'completed',
    });
    return { action: 'closed', issueNumber: existing.number };
  }

  const formattedTitle = formatGateTitle({ title, workflow, summary });
  const body = buildGateBody(options);

  if (existing) {
    const updated = await client.updateIssue(existing.number, {
      title: formattedTitle,
      body,
      labels: GATE_LABELS,
    });
    return {
      action: 'updated',
      issueNumber: updated.number ?? existing.number,
      url: updated.html_url ?? existing.html_url,
    };
  }

  const created = await client.createIssue({
    title: formattedTitle,
    body,
    labels: GATE_LABELS,
  });
  return {
    action: 'created',
    issueNumber: created.number,
    url: created.html_url,
  };
}

/**
 * Create a lightweight GitHub REST API client using fetch (zero external deps).
 */
export function createGitHubClient({
  token,
  owner,
  repo,
  apiBaseUrl = 'https://api.github.com',
  fetchImpl = globalThis.fetch,
}) {
  if (!token || !owner || !repo) {
    throw new Error('token, owner, and repo are required for createGitHubClient.');
  }

  async function request(path, { method = 'GET', body } = {}) {
    const response = await fetchImpl(`${apiBaseUrl}${path}`, {
      method,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

    if (!response.ok) {
      const text = (await response.text?.().catch(() => '')) ?? '';
      throw new Error(`GitHub API ${method} ${path} failed (${response.status}): ${text}`);
    }

    return response.json();
  }

  async function paginate(buildPath) {
    const items = [];
    for (let page = 1; page <= 10; page += 1) {
      const batch = await request(buildPath(page));
      items.push(...batch);
      if (batch.length < 100) {
        break;
      }
    }
    return items;
  }

  return {
    async listOpenIssues() {
      const items = await paginate(
        (page) =>
          `/repos/${owner}/${repo}/issues?state=open&labels=maintenance&per_page=100&page=${page}`,
      );
      return items.filter((item) => !item.pull_request);
    },

    listOpenPulls() {
      return paginate(
        (page) => `/repos/${owner}/${repo}/pulls?state=open&per_page=100&page=${page}`,
      );
    },

    createIssue(payload) {
      return request(`/repos/${owner}/${repo}/issues`, { method: 'POST', body: payload });
    },

    updateIssue(issueNumber, payload) {
      return request(`/repos/${owner}/${repo}/issues/${issueNumber}`, {
        method: 'PATCH',
        body: payload,
      });
    },

    createComment(issueNumber, body) {
      return request(`/repos/${owner}/${repo}/issues/${issueNumber}/comments`, {
        method: 'POST',
        body: { body },
      });
    },
  };
}

async function runCli() {
  const args = process.argv.slice(2);
  const inputIdx = args.indexOf('--input');
  const raw =
    inputIdx !== -1 && args[inputIdx + 1]
      ? readFileSync(args[inputIdx + 1], 'utf8')
      : readFileSync(0, 'utf8');
  const payload = JSON.parse(raw);

  const repository = payload.repository ?? process.env.GITHUB_REPOSITORY ?? '';
  const [owner, repo] = repository.split('/');
  const token = process.env.GITHUB_TOKEN ?? '';

  const client = createGitHubClient({ token, owner, repo });
  const result = await syncGateIssue(client, payload);
  process.stdout.write(`${JSON.stringify(result)}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
