import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runGitCleanup } from './git-cleanup.mjs';

function git(cwd, args) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Test User',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test User',
      GIT_COMMITTER_EMAIL: 'test@example.com',
    },
  }).trim();
}

function createTempRepo() {
  const root = mkdtempSync(join(tmpdir(), 'git-cleanup-test-'));
  const remoteDir = join(root, 'remote.git');
  const localDir = join(root, 'local');

  git(root, ['init', '--bare', '--initial-branch=main', remoteDir]);
  git(root, ['clone', remoteDir, localDir]);
  git(localDir, ['checkout', '-B', 'main']);
  writeFileSync(join(localDir, 'README.md'), 'init\n');
  git(localDir, ['add', 'README.md']);
  git(localDir, ['commit', '-m', 'init']);
  git(localDir, ['push', '-u', 'origin', 'main']);

  return {
    root,
    remoteDir,
    localDir,
    cleanup() {
      rmSync(root, { recursive: true, force: true });
    },
  };
}

function branchExists(cwd, branch) {
  const out = git(cwd, ['branch', '--list', branch]);
  return out.length > 0;
}

describe('git-cleanup', () => {
  it('deletes merged local branches reachable from main while protecting main and current branch', async () => {
    const repo = createTempRepo();
    try {
      git(repo.localDir, ['checkout', '-b', 'feat/merged']);
      writeFileSync(join(repo.localDir, 'a.txt'), 'a\n');
      git(repo.localDir, ['add', 'a.txt']);
      git(repo.localDir, ['commit', '-m', 'feat a']);

      git(repo.localDir, ['checkout', 'main']);
      git(repo.localDir, ['merge', '--no-ff', 'feat/merged', '-m', 'merge feat/merged']);
      git(repo.localDir, ['push', 'origin', 'main']);

      git(repo.localDir, ['checkout', '-b', 'feat/current']);

      const dryResult = await runGitCleanup({ cwd: repo.localDir, dryRun: true });
      assert.equal(dryResult.dryRun, true);
      assert.ok(dryResult.deletedBranches.includes('feat/merged'));
      assert.equal(branchExists(repo.localDir, 'feat/merged'), true);

      const result = await runGitCleanup({ cwd: repo.localDir, dryRun: false });
      assert.ok(result.deletedBranches.includes('feat/merged'));
      assert.equal(branchExists(repo.localDir, 'feat/merged'), false);
      assert.equal(branchExists(repo.localDir, 'main'), true);
      assert.equal(branchExists(repo.localDir, 'feat/current'), true);
    } finally {
      repo.cleanup();
    }
  });

  it('protects branches in active worktrees, prunes dead worktree metadata, and reports active worktrees', async () => {
    const repo = createTempRepo();
    try {
      git(repo.localDir, ['branch', 'feat/in-worktree']);
      const wtActive = join(repo.root, 'wt-active');
      git(repo.localDir, ['worktree', 'add', wtActive, 'feat/in-worktree']);
      writeFileSync(join(wtActive, 'dirty.txt'), 'uncommitted\n');

      git(repo.localDir, ['branch', 'feat/dead-wt']);
      const wtDead = join(repo.root, 'wt-dead');
      git(repo.localDir, ['worktree', 'add', wtDead, 'feat/dead-wt']);
      rmSync(wtDead, { recursive: true, force: true });

      const result = await runGitCleanup({ cwd: repo.localDir, dryRun: false });
      assert.equal(branchExists(repo.localDir, 'feat/in-worktree'), true);
      assert.equal(branchExists(repo.localDir, 'feat/dead-wt'), false);
      assert.equal(result.prunedWorktrees, 1);

      const reported = result.worktrees.find((w) => w.branch === 'feat/in-worktree');
      assert.ok(reported);
      assert.equal(reported.dirty, true);
      assert.match(reported.path, /wt-active$/);
      assert.ok(typeof reported.age === 'string' && reported.age.length > 0);
    } finally {
      repo.cleanup();
    }
  });

  it('auto-deletes pushed local research/* branches but keeps unpushed research/* branches', async () => {
    const repo = createTempRepo();
    try {
      git(repo.localDir, ['checkout', '-b', 'research/pushed']);
      writeFileSync(join(repo.localDir, 'r1.md'), 'r1\n');
      git(repo.localDir, ['add', 'r1.md']);
      git(repo.localDir, ['commit', '-m', 'research 1']);
      git(repo.localDir, ['push', '-u', 'origin', 'research/pushed']);

      git(repo.localDir, ['checkout', 'main']);
      git(repo.localDir, ['checkout', '-b', 'research/unpushed']);
      writeFileSync(join(repo.localDir, 'r2.md'), 'r2\n');
      git(repo.localDir, ['add', 'r2.md']);
      git(repo.localDir, ['commit', '-m', 'research 2']);

      git(repo.localDir, ['checkout', 'main']);

      const result = await runGitCleanup({ cwd: repo.localDir, dryRun: false });
      assert.ok(result.deletedBranches.includes('research/pushed'));
      assert.equal(branchExists(repo.localDir, 'research/pushed'), false);
      assert.equal(branchExists(repo.localDir, 'research/unpushed'), true);
      assert.ok(result.unmergedBranches.includes('research/unpushed'));
    } finally {
      repo.cleanup();
    }
  });

  it('deletes squash-merged [gone] branches when PR is confirmed merged, and preserves unverified [gone] branches offline', async () => {
    const repo = createTempRepo();
    try {
      // Create two branches pushed to origin, then delete both on origin so they become [gone]
      git(repo.localDir, ['checkout', '-b', 'feat/squash-merged']);
      writeFileSync(join(repo.localDir, 's1.txt'), 's1\n');
      git(repo.localDir, ['add', 's1.txt']);
      git(repo.localDir, ['commit', '-m', 'squash 1']);
      git(repo.localDir, ['push', '-u', 'origin', 'feat/squash-merged']);

      git(repo.localDir, ['checkout', 'main']);
      git(repo.localDir, ['checkout', '-b', 'feat/unverified-gone']);
      writeFileSync(join(repo.localDir, 's2.txt'), 's2\n');
      git(repo.localDir, ['add', 's2.txt']);
      git(repo.localDir, ['commit', '-m', 'gone 2']);
      git(repo.localDir, ['push', '-u', 'origin', 'feat/unverified-gone']);

      git(repo.localDir, ['checkout', 'main']);
      git(repo.localDir, ['push', 'origin', '--delete', 'feat/squash-merged']);
      git(repo.localDir, ['push', 'origin', '--delete', 'feat/unverified-gone']);

      // Online: gh confirms feat/squash-merged is merged, feat/unverified-gone is not
      let output = '';
      const onlineResult = await runGitCleanup({
        cwd: repo.localDir,
        dryRun: false,
        checkPrMerged: async (branch) => branch === 'feat/squash-merged',
        write: (chunk) => {
          output += chunk;
        },
      });

      assert.ok(onlineResult.deletedBranches.includes('feat/squash-merged'));
      assert.equal(branchExists(repo.localDir, 'feat/squash-merged'), false);
      assert.equal(branchExists(repo.localDir, 'feat/unverified-gone'), true);
      assert.ok(onlineResult.unverifiedGoneBranches.includes('feat/unverified-gone'));
      assert.match(output, /git branch -D feat\/unverified-gone/);

      // Offline fallback: gh throws/unavailable -> never force-delete [gone] branches
      git(repo.localDir, ['checkout', '-b', 'feat/offline-gone']);
      writeFileSync(join(repo.localDir, 's3.txt'), 's3\n');
      git(repo.localDir, ['add', 's3.txt']);
      git(repo.localDir, ['commit', '-m', 'gone 3']);
      git(repo.localDir, ['push', '-u', 'origin', 'feat/offline-gone']);
      git(repo.localDir, ['checkout', 'main']);
      git(repo.localDir, ['push', 'origin', '--delete', 'feat/offline-gone']);

      let offlineOutput = '';
      const offlineResult = await runGitCleanup({
        cwd: repo.localDir,
        dryRun: false,
        checkPrMerged: async () => null,
        write: (chunk) => {
          offlineOutput += chunk;
        },
      });

      assert.equal(offlineResult.ghAvailable, false);
      assert.equal(branchExists(repo.localDir, 'feat/offline-gone'), true);
      assert.ok(offlineResult.unverifiedGoneBranches.includes('feat/offline-gone'));
      assert.match(offlineOutput, /offline|unavailable/i);
      assert.match(offlineOutput, /git branch -D feat\/offline-gone/);
    } finally {
      repo.cleanup();
    }
  });
});
