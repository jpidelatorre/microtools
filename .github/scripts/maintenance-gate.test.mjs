import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  GATE_LABELS,
  buildGateBody,
  createGitHubClient,
  formatGateTitle,
  syncGateIssue,
} from './maintenance-gate.mjs';

describe('maintenance-gate', () => {
  it('formats gate titles with [Gate] prefix and workflow', () => {
    assert.equal(
      formatGateTitle({ workflow: 'stale-branches', summary: '3 orphaned branches' }),
      '[Gate] stale-branches: 3 orphaned branches',
    );
    assert.equal(
      formatGateTitle({ title: '[Gate] Security audit (high/critical)' }),
      '[Gate] Security audit (high/critical)',
    );
  });

  it('builds gate body with marker, summary, severity-ordered checklist, and handling', () => {
    const body = buildGateBody({
      id: 'npm-audit',
      trigger: 'Weekly scheduled audit',
      checkedAt: '2026-12-03T00:00:00Z',
      runUrl: 'https://github.com/jpidelatorre/microtools/actions/runs/123',
      summary: 'High or critical vulnerabilities detected.',
      actions: [
        { severity: 'low', text: 'Review minor advisory in foo' },
        { severity: 'critical', text: 'Upgrade bar to 2.0.0 (`npm install bar@2.0.0`)' },
        { severity: 'high', text: 'Patch baz (`npm audit fix`)' },
      ],
    });

    assert.ok(body.startsWith('<!-- maintenance-gate:npm-audit -->\n'));
    assert.match(body, /## Summary/);
    assert.match(body, /Weekly scheduled audit/);
    assert.match(body, /2026-12-03T00:00:00Z/);
    assert.match(body, /https:\/\/github\.com\/jpidelatorre\/microtools\/actions\/runs\/123/);
    assert.match(body, /High or critical vulnerabilities detected\./);

    const actionsSection = body.split('## Proposed Actions')[1].split('## Handling')[0];
    const lines = actionsSection
      .trim()
      .split('\n')
      .filter((line) => line.startsWith('- [ ] '));
    assert.deepEqual(lines, [
      '- [ ] **[critical]** Upgrade bar to 2.0.0 (`npm install bar@2.0.0`)',
      '- [ ] **[high]** Patch baz (`npm audit fix`)',
      '- [ ] **[low]** Review minor advisory in foo',
    ]);

    assert.match(body, /## Handling/);
    assert.match(body, /completed/);
    assert.match(body, /not_planned/);
  });

  it('creates an unassigned gate issue with required labels when none is open', async () => {
    const calls = [];
    const client = {
      async listOpenIssues() {
        return [{ number: 10, body: '<!-- maintenance-gate:other-gate -->\n...' }];
      },
      async createIssue(payload) {
        calls.push({ op: 'create', payload });
        return { number: 42, html_url: 'https://github.com/jpidelatorre/microtools/issues/42' };
      },
      async updateIssue(issueNumber, payload) {
        calls.push({ op: 'update', issueNumber, payload });
        return { number: issueNumber };
      },
      async createComment(issueNumber, body) {
        calls.push({ op: 'comment', issueNumber, body });
      },
    };

    const result = await syncGateIssue(client, {
      id: 'stale-branches',
      workflow: 'Stale remote branches',
      summary: '2 orphaned branches',
      checkedAt: '2026-12-03T00:00:00Z',
      actions: ['Delete `origin/old-branch`'],
    });

    assert.equal(result.action, 'created');
    assert.equal(result.issueNumber, 42);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].op, 'create');
    assert.deepEqual(calls[0].payload.labels, GATE_LABELS);
    assert.equal(calls[0].payload.assignees, undefined);
    assert.equal(calls[0].payload.title, '[Gate] Stale remote branches: 2 orphaned branches');
    assert.ok(calls[0].payload.body.startsWith('<!-- maintenance-gate:stale-branches -->\n'));
  });

  it('updates an existing open gate issue in-place without commenting', async () => {
    const calls = [];
    const client = {
      async listOpenIssues() {
        return [{ number: 77, body: '<!-- maintenance-gate:doc-drift -->\nold body' }];
      },
      async createIssue() {
        throw new Error('should not create');
      },
      async updateIssue(issueNumber, payload) {
        calls.push({ op: 'update', issueNumber, payload });
        return {
          number: issueNumber,
          html_url: 'https://github.com/jpidelatorre/microtools/issues/77',
        };
      },
      async createComment() {
        throw new Error('should not comment');
      },
    };

    const result = await syncGateIssue(client, {
      id: 'doc-drift',
      title: '[Gate] Docs & skills drift',
      checkedAt: '2026-12-03T01:00:00Z',
      actions: [{ severity: 'medium', text: 'Update `docs/toolchain.md`' }],
    });

    assert.equal(result.action, 'updated');
    assert.equal(result.issueNumber, 77);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].op, 'update');
    assert.equal(calls[0].issueNumber, 77);
    assert.deepEqual(calls[0].payload.labels, GATE_LABELS);
  });

  it('auto-closes an open rolling gate issue as completed when zero actions remain', async () => {
    const calls = [];
    const client = {
      async listOpenIssues() {
        return [{ number: 88, body: '<!-- maintenance-gate:npm-audit -->\nold body' }];
      },
      async createIssue() {
        throw new Error('should not create');
      },
      async updateIssue(issueNumber, payload) {
        calls.push({ op: 'update', issueNumber, payload });
        return { number: issueNumber };
      },
      async createComment(issueNumber, body) {
        calls.push({ op: 'comment', issueNumber, body });
      },
    };

    const result = await syncGateIssue(client, {
      id: 'npm-audit',
      title: '[Gate] Security audit (high/critical)',
      actions: [],
    });

    assert.equal(result.action, 'closed');
    assert.equal(result.issueNumber, 88);
    assert.deepEqual(calls, [
      { op: 'comment', issueNumber: 88, body: 'Condition cleared' },
      { op: 'update', issueNumber: 88, payload: { state: 'closed', state_reason: 'completed' } },
    ]);
  });

  it('does nothing when zero actions remain and no gate issue is open', async () => {
    const client = {
      async listOpenIssues() {
        return [];
      },
      async createIssue() {
        throw new Error('should not create');
      },
      async updateIssue() {
        throw new Error('should not update');
      },
      async createComment() {
        throw new Error('should not comment');
      },
    };

    const result = await syncGateIssue(client, {
      id: 'stale-branches',
      workflow: 'Stale remote branches',
      actions: [],
    });

    assert.equal(result.action, 'noop');
  });

  it('does not auto-close when autoClose is false', async () => {
    const client = {
      async listOpenIssues() {
        return [{ number: 99, body: '<!-- maintenance-gate:retro-pr-12 -->\n...' }];
      },
      async createIssue() {
        throw new Error('should not create');
      },
      async updateIssue() {
        throw new Error('should not update');
      },
      async createComment() {
        throw new Error('should not comment');
      },
    };

    const result = await syncGateIssue(client, {
      id: 'retro-pr-12',
      title: '[Gate] Retro: PR #12',
      actions: [],
      autoClose: false,
    });

    assert.equal(result.action, 'noop');
  });

  it('createGitHubClient sends authenticated REST requests and excludes pull requests', async () => {
    const requests = [];
    const mockFetch = async (url, init = {}) => {
      requests.push({ url, method: init.method ?? 'GET', headers: init.headers, body: init.body });
      if (url.includes('/issues?')) {
        return {
          ok: true,
          status: 200,
          async json() {
            return [
              { number: 1, body: '<!-- maintenance-gate:stale-branches -->' },
              { number: 2, pull_request: {}, body: '<!-- maintenance-gate:stale-branches -->' },
            ];
          },
        };
      }
      return {
        ok: true,
        status: 201,
        async json() {
          return { number: 3 };
        },
      };
    };

    const client = createGitHubClient({
      token: 'test-token',
      owner: 'jpidelatorre',
      repo: 'microtools',
      fetchImpl: mockFetch,
    });

    const open = await client.listOpenIssues();
    assert.equal(open.length, 1);
    assert.equal(open[0].number, 1);
    assert.match(
      requests[0].url,
      /\/repos\/jpidelatorre\/microtools\/issues\?state=open&labels=maintenance/,
    );
    assert.equal(requests[0].headers.Authorization, 'Bearer test-token');

    await client.createIssue({ title: '[Gate] Test', body: 'body', labels: GATE_LABELS });
    assert.equal(requests[1].method, 'POST');
    assert.match(requests[1].url, /\/repos\/jpidelatorre\/microtools\/issues$/);
  });

  it('createGitHubClient.listOpenPulls paginates open PRs up to 10 pages', async () => {
    const requestedUrls = [];
    let pageCalls = 0;
    const mockFetch = async (url) => {
      requestedUrls.push(url);
      pageCalls += 1;
      const batch =
        pageCalls === 1
          ? Array.from({ length: 100 }, (_, i) => ({ number: i + 1, head: { ref: `pr-${i + 1}` } }))
          : [{ number: 101, head: { ref: 'pr-101' } }];
      return {
        ok: true,
        status: 200,
        async json() {
          return batch;
        },
      };
    };

    const client = createGitHubClient({
      token: 'test-token',
      owner: 'jpidelatorre',
      repo: 'microtools',
      fetchImpl: mockFetch,
    });

    const pulls = await client.listOpenPulls();
    assert.equal(pulls.length, 101);
    assert.equal(requestedUrls.length, 2);
    assert.match(
      requestedUrls[0],
      /\/repos\/jpidelatorre\/microtools\/pulls\?state=open&per_page=100&page=1$/,
    );
    assert.match(
      requestedUrls[1],
      /\/repos\/jpidelatorre\/microtools\/pulls\?state=open&per_page=100&page=2$/,
    );
  });
});
