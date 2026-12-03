import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { findStaleBranches, listOpenPrHeads, syncStaleBranchesGate } from './stale-branches.mjs';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('stale-branches', () => {
  it('excludes main, HEAD, research/*, open PR branches, and branches <= 14 days old', () => {
    const nowMs = Date.parse('2026-12-03T00:00:00Z');
    const branches = [
      { name: 'main', lastCommitMs: nowMs - 60 * DAY_MS },
      { name: 'HEAD', lastCommitMs: nowMs - 60 * DAY_MS },
      { name: 'research/permanent-doc', lastCommitMs: nowMs - 90 * DAY_MS },
      { name: 'feat/has-open-pr', lastCommitMs: nowMs - 30 * DAY_MS },
      { name: 'feat/recent', lastCommitMs: nowMs - 14 * DAY_MS },
      { name: 'feat/stale-15d', lastCommitMs: nowMs - 15 * DAY_MS },
      { name: 'chore/stale-40d', lastCommitMs: nowMs - 40 * DAY_MS },
    ];

    const stale = findStaleBranches({
      branches,
      openPrHeads: new Set(['feat/has-open-pr']),
      nowMs,
      maxAgeDays: 14,
    });

    assert.deepEqual(
      stale.map((b) => b.name),
      ['chore/stale-40d', 'feat/stale-15d'],
    );
    assert.equal(stale[0].inactiveDays, 40);
    assert.equal(stale[1].inactiveDays, 15);
  });

  it('opens/updates gate issue when stale branches exist and auto-closes when cleared', async () => {
    const calls = [];
    let openIssues = [];
    const client = {
      async listOpenIssues() {
        return openIssues;
      },
      async createIssue(payload) {
        calls.push({ op: 'create', payload });
        const created = { number: 55, html_url: 'https://example.com/issues/55', ...payload };
        openIssues = [created];
        return created;
      },
      async updateIssue(issueNumber, payload) {
        calls.push({ op: 'update', issueNumber, payload });
        if (payload.state === 'closed') {
          openIssues = [];
        }
        return { number: issueNumber };
      },
      async createComment(issueNumber, body) {
        calls.push({ op: 'comment', issueNumber, body });
      },
    };

    const nowMs = Date.parse('2026-12-03T00:00:00Z');
    const createdRes = await syncStaleBranchesGate({
      client,
      branches: [{ name: 'feat/old', lastCommitMs: nowMs - 20 * DAY_MS }],
      openPrHeads: new Set(),
      nowMs,
      trigger: 'Weekly scheduled stale branch check',
    });

    assert.equal(createdRes.action, 'created');
    assert.equal(calls[0].payload.title, '[Gate] Stale remote branches: 1 orphaned branch');
    assert.match(calls[0].payload.body, /<!-- maintenance-gate:stale-branches -->/);
    assert.match(calls[0].payload.body, /origin\/feat\/old/);

    const closedRes = await syncStaleBranchesGate({
      client,
      branches: [{ name: 'main', lastCommitMs: nowMs - 20 * DAY_MS }],
      openPrHeads: new Set(),
      nowMs,
    });

    assert.equal(closedRes.action, 'closed');
    assert.equal(calls.at(-1).payload.state, 'closed');
  });

  it('listOpenPrHeads collects head refs from client.listOpenPulls()', async () => {
    let called = 0;
    const client = {
      async listOpenPulls() {
        called += 1;
        return [
          { number: 1, head: { ref: 'feat/one' } },
          { number: 2, head: {} },
          { number: 3, head: { ref: 'fix/two' } },
        ];
      },
    };

    const heads = await listOpenPrHeads(client);
    assert.equal(called, 1);
    assert.deepEqual([...heads].sort(), ['feat/one', 'fix/two']);
  });
});
