import { execFileSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

function runGit(cwd, args, { allowFail = false } = {}) {
  try {
    return {
      ok: true,
      stdout: execFileSync('git', args, {
        cwd,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      }),
    };
  } catch (error) {
    if (allowFail) {
      return { ok: false, stdout: error.stdout ?? '', stderr: error.stderr ?? '' };
    }
    throw error;
  }
}

function defaultCheckPrMerged(cwd, branch) {
  try {
    const stdout = execFileSync(
      'gh',
      ['pr', 'list', '--head', branch, '--state', 'merged', '--json', 'number', '--limit', '1'],
      { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    );
    const parsed = JSON.parse(stdout);
    return Array.isArray(parsed) && parsed.length > 0;
  } catch {
    return null;
  }
}

function getCurrentBranch(cwd) {
  const res = runGit(cwd, ['symbolic-ref', '--quiet', '--short', 'HEAD'], { allowFail: true });
  return res.ok ? res.stdout.trim() : null;
}

function listLocalBranches(cwd) {
  const res = runGit(cwd, [
    'for-each-ref',
    '--format=%(refname:short)%09%(upstream:short)%09%(upstream:track)%09%(objectname)',
    'refs/heads',
  ]);
  return res.stdout
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [name, upstream = '', track = '', sha = ''] = line.split('\t');
      return { name, upstream, track, sha };
    });
}

function remoteRefExists(cwd, remoteBranch) {
  return runGit(cwd, ['show-ref', '--verify', '--quiet', `refs/remotes/${remoteBranch}`], {
    allowFail: true,
  }).ok;
}

function listWorktrees(cwd) {
  const res = runGit(cwd, ['worktree', 'list', '--porcelain'], { allowFail: true });
  if (!res.ok) {
    return [];
  }
  const blocks = res.stdout
    .trim()
    .split(/\n\s*\n/)
    .filter(Boolean);
  return blocks.map((block) => {
    const entry = { path: '', head: '', branch: null, prunable: false };
    for (const line of block.split('\n')) {
      if (line.startsWith('worktree ')) {
        entry.path = line.slice('worktree '.length).trim();
      } else if (line.startsWith('HEAD ')) {
        entry.head = line.slice('HEAD '.length).trim();
      } else if (line.startsWith('branch ')) {
        const ref = line.slice('branch '.length).trim();
        entry.branch = ref.startsWith('refs/heads/') ? ref.slice('refs/heads/'.length) : ref;
      } else if (line.startsWith('prunable')) {
        entry.prunable = true;
      }
    }
    return entry;
  });
}

function formatAge(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

function inspectWorktree(entry, nowMs) {
  let dirty = false;
  let age = 'unknown';

  if (entry.path && existsSync(entry.path)) {
    const statusRes = runGit(entry.path, ['status', '--porcelain'], { allowFail: true });
    dirty = statusRes.ok && statusRes.stdout.trim().length > 0;

    const logRes = runGit(entry.path, ['log', '-1', '--format=%ct'], { allowFail: true });
    if (logRes.ok && logRes.stdout.trim()) {
      const commitMs = Number(logRes.stdout.trim()) * 1000;
      if (!Number.isNaN(commitMs)) {
        age = formatAge(nowMs - commitMs);
      }
    } else {
      try {
        age = formatAge(nowMs - statSync(entry.path).mtimeMs);
      } catch {
        // ignore stat errors
      }
    }
  }

  return {
    path: entry.path,
    branch: entry.branch ?? '(detached)',
    dirty,
    age,
  };
}

function isReachableFrom(cwd, branch, targetRef) {
  return runGit(cwd, ['merge-base', '--is-ancestor', branch, targetRef], { allowFail: true }).ok;
}

/**
 * Format the local-only structured cleanup report for stdout.
 */
export function formatCleanupReport({
  dryRun,
  prunedWorktrees,
  deletedBranches,
  unmergedBranches,
  unverifiedGoneBranches,
  worktrees,
  ghAvailable,
}) {
  const lines = [];
  const modeLabel = dryRun ? ' (dry-run)' : '';
  lines.push(`=== Git Cleanup Report${modeLabel} ===`);

  if (!ghAvailable) {
    lines.push(
      'Note: GitHub CLI (gh) unavailable or offline; skipped PR merge verification for [gone] branches.',
    );
  }

  lines.push('');
  lines.push(
    deletedBranches.length > 0
      ? `${dryRun ? 'Would delete' : 'Deleted'} branches (${deletedBranches.length}): ${deletedBranches.join(', ')}`
      : `${dryRun ? 'Would delete' : 'Deleted'} branches: none`,
  );
  lines.push(`${dryRun ? 'Would prune' : 'Pruned'} dead worktree entries: ${prunedWorktrees}`);

  if (unmergedBranches.length > 0) {
    lines.push('');
    lines.push(`Unmerged local branches (${unmergedBranches.length}):`);
    for (const branch of unmergedBranches) {
      lines.push(`  - ${branch}  ->  git branch -D ${branch}`);
    }
  }

  if (unverifiedGoneBranches.length > 0) {
    lines.push('');
    lines.push(`Unverified [gone] branches (${unverifiedGoneBranches.length}):`);
    for (const branch of unverifiedGoneBranches) {
      lines.push(`  - ${branch}  ->  git branch -D ${branch}`);
    }
  }

  if (worktrees.length > 0) {
    lines.push('');
    lines.push(`Existing worktrees (${worktrees.length}):`);
    for (const wt of worktrees) {
      const status = wt.dirty ? 'dirty' : 'clean';
      lines.push(`  - ${wt.path} [${wt.branch}] (${status}, age ${wt.age})`);
    }
  }

  lines.push('');
  return `${lines.join('\n')}\n`;
}

/**
 * Run local git cleanup and print a structured report.
 */
export async function runGitCleanup({
  cwd = process.cwd(),
  dryRun = false,
  now = () => Date.now(),
  checkPrMerged = (branch) => defaultCheckPrMerged(cwd, branch),
  write = (chunk) => process.stdout.write(chunk),
} = {}) {
  if (!dryRun) {
    runGit(cwd, ['fetch', '--prune'], { allowFail: true });
  }

  const rawWorktrees = listWorktrees(cwd);
  const prunableWorktrees = rawWorktrees.filter((w) => w.prunable);
  if (!dryRun && prunableWorktrees.length > 0) {
    runGit(cwd, ['worktree', 'prune'], { allowFail: true });
  }

  const activeWorktrees = rawWorktrees.filter((w) => !w.prunable);
  const nowMs = now();
  const worktrees = activeWorktrees.map((w) => inspectWorktree(w, nowMs));

  const currentBranch = getCurrentBranch(cwd);
  const protectedBranches = new Set(['main']);
  if (currentBranch) {
    protectedBranches.add(currentBranch);
  }
  for (const wt of activeWorktrees) {
    if (wt.branch) {
      protectedBranches.add(wt.branch);
    }
  }

  const branches = listLocalBranches(cwd);
  const mainTarget = branches.some((b) => b.name === 'main') ? 'main' : 'origin/main';

  const deletedBranches = [];
  const unmergedBranches = [];
  const unverifiedGoneBranches = [];
  let ghAvailable = true;

  for (const branch of branches) {
    if (protectedBranches.has(branch.name)) {
      continue;
    }

    if (isReachableFrom(cwd, branch.name, mainTarget)) {
      if (!dryRun) {
        runGit(cwd, ['branch', '-d', branch.name]);
      }
      deletedBranches.push(branch.name);
      continue;
    }

    if (branch.name.startsWith('research/')) {
      const remoteRef = `origin/${branch.name}`;
      if (remoteRefExists(cwd, remoteRef) && isReachableFrom(cwd, branch.name, remoteRef)) {
        if (!dryRun) {
          runGit(cwd, ['branch', '-D', branch.name]);
        }
        deletedBranches.push(branch.name);
      } else {
        unmergedBranches.push(branch.name);
      }
      continue;
    }

    if (branch.track.includes('[gone]')) {
      if (ghAvailable) {
        const merged = await checkPrMerged(branch.name);
        if (merged === null) {
          ghAvailable = false;
        } else if (merged) {
          if (!dryRun) {
            runGit(cwd, ['branch', '-D', branch.name]);
          }
          deletedBranches.push(branch.name);
          continue;
        }
      }
      unverifiedGoneBranches.push(branch.name);
      continue;
    }

    unmergedBranches.push(branch.name);
  }

  const result = {
    dryRun,
    prunedWorktrees: prunableWorktrees.length,
    deletedBranches,
    unmergedBranches,
    unverifiedGoneBranches,
    worktrees,
    ghAvailable,
  };

  write(formatCleanupReport(result));
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dryRun = process.argv.includes('--dry-run');
  runGitCleanup({ dryRun }).catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
