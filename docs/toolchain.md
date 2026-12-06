# Toolchain & Maintenance

> **Source-of-truth boundary:** [package.json](../package.json) and [.github/workflows/](../.github/workflows) are authoritative for exact scripts, dependency versions, and cron schedules. This document is authoritative for conventions, gotchas, workflow rationale, and maintenance gate contracts.

## 1. Runtime & Local Commands

- **Runtime:** Node.js `>=26.0.0` (`engines.node`) and npm `11` (`packageManager` in [package.json](../package.json)).
- **Sandboxed shell sessions:** Sandboxed sessions hide `/home/box/.local/share/vite-plus/bin` and fall back to `/usr/bin/node` (v22.22.1), so Angular CLI commands (`npm run build`, `npm test`, `npm run test:e2e`, and Husky pre-commit `git commit`) require unsandboxed execution (`BypassSandbox: true`) to resolve Node v26 (`/home/box/.local/share/vite-plus/bin/node`).
- **Build order:** `npm run build` runs `npm run build:libs` (`plugin-sdk` → `core` → `ui` → `tools`) before building `microtools-app`. Run `build:libs` (or `npm run build`) after changing any library's public API so downstream projects see updated outputs.
- **Zero-warning baseline:** `npm run build`, `npm run typecheck`, and `npm test` must stay warning- and stderr-free. Enforced through coding standards and native CI error gates rather than log scraping.
- **When to run `npm run test:e2e`:** Run Playwright E2E tests locally whenever changes touch `projects/microtools-app/`, `projects/ui/`, `projects/tools/`, or `e2e/` (CI runs `test:e2e` on Chromium on every PR and `main` push).
- **Formatting & typecheck:** Use `npm run format` / `npm run format:check` (Prettier) and `npm run typecheck` (`ngc --noEmit` across all library specs and app configs).

## 2. Library & Workspace Conventions

- **Angular library builder:** All four libraries (`plugin-sdk`, `core`, `ui`, `tools`) use `@angular/build:library` in [angular.json](../angular.json) with `package.json#exports` (for example, `".": "./src/public-api.ts"`). Do not reintroduce `ng-package.json` or `ng-packagr`.
- **Vitest ESM config:** [vitest-base.config.mts](../vitest-base.config.mts) uses `.mts` to avoid Node ESM-in-CJS warnings and configures `jsdom`, `maxWorkers: 2`, `--no-experimental-webstorage`, and `test-setup.ts`.
- **Monaco test stubs:** Unit tests that mount `App` or `ToolWorkspaceHost` (such as [app.spec.ts](../projects/microtools-app/src/app/app.spec.ts) and [tool-workspace-host.spec.ts](../projects/ui/src/lib/workspace/tool-workspace-host.spec.ts)) must provide a no-op `provideMonaco({ getWorker: () => ({ postMessage() {}, terminate() {} }) as unknown as Worker })` stub so `MonacoLoaderService` does not emit worker stderr.
- **Component style budget:** `anyComponentStyle` in [angular.json](../angular.json) warns at `8kB` and errors at `16kB`. Keep styles component-scoped and decompose large views into internal sub-components with native CSS nesting (see [CODING_STANDARDS.md](../CODING_STANDARDS.md)).
- **Pre-commit hooks:** Husky ([.husky/pre-commit](../.husky/pre-commit)) runs `npx lint-staged` ([.lintstagedrc](../.lintstagedrc) formats staged files with Prettier), `npm run typecheck`, and `npm run test`.

## 3. CI & Quality Gates

[.github/workflows/ci.yml](../.github/workflows/ci.yml) runs on every pull request, push to `main`, and manual `workflow_dispatch` using the shared [.github/actions/setup-workspace/action.yml](../.github/actions/setup-workspace/action.yml) composite action:

- **PR concurrency:** Grouped by workflow and ref with `cancel-in-progress: ${{ github.ref != 'refs/heads/main' }}`, so superseded PR runs cancel automatically while `main` runs always complete.
- **Parallel & staged jobs:**
  - `Format` (`npm run format:check`), `Typecheck` (`npm run typecheck`), `Unit Tests` (`npm test` + `node --test .github/scripts/*.test.mjs scripts/*.test.mjs`), and `Build` (`npm run build`, uploading `dist/` as `dist-build` for 1 day) run in parallel.
  - `E2E Tests` (`needs: [build]`) downloads `dist-build` into `dist/`, installs Chromium, and runs `npm run test:e2e`, enabling per-check PR visibility and targeted re-runs of failed jobs.
- **Playwright artifacts:** `playwright-report/` is uploaded for 7 days only on failure (`if: failure()`).

## 4. Post-Work & Architecture Cadence

- **Branch handoff (`/post-work`):** Use [the post-work skill](../.agents/skills/post-work/SKILL.md) when a feature branch is ready to ship. It enforces a 5-step sequence:
  1. **Pre-flight:** Verify non-`main` branch, clean working tree, and at least one commit ahead of `main` (halts otherwise).
  2. **Local verification:** Run `typecheck`, `build`, `test`, and conditional `test:e2e` (halts on failure).
  3. **Code review:** Run `/code-review` against `main` (halts on blocking findings).
  4. **Draft PR:** Push branch and create or update a Draft PR using `/pr` (idempotent on re-run).
  5. **Non-interactive `/retro` + doc-sync:** Check `CONTEXT.md`, `CODING_STANDARDS.md`, `ROADMAP.md`, and `docs/toolchain.md` without polluting the feature branch with steering edits. If actionable findings exist, upsert one `[Gate] Retro: PR #<N> — <PR title>` issue and link it in the PR.
- **Architecture cadence:** `/improve-codebase-architecture` is run **manually and locally** (no scheduled automation or GitHub Issue gate). Whenever `projects/` changed on a branch, `/post-work` appends a reminder at the end of its summary and in `## Handling` of any opened retro gate issue.

## 5. Automated Maintenance & Human-Attention Gates

| Surface               | Trigger / Cadence                                                                       | Scope & Behavior                                                                                                                                                                                                    | Implementation                                                                                                                               |
| --------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Local git cleanup     | On-demand (`npm run git:cleanup`, supports `--dry-run`) & weekly Antigravity automation | Prunes merged local branches and dead worktrees; checks `gh` PR merge status with offline fallback; prints local-only report for unmerged branches and active worktrees (no git hook)                               | [scripts/git-cleanup.mjs](../scripts/git-cleanup.mjs)                                                                                        |
| Stale remote branches | Weekly Monday 09:00 UTC & `workflow_dispatch`                                           | Flags orphaned remote branches inactive `> 14` days (excluding `main`, `HEAD`, `research/*`, and open PR heads) via `[Gate]` issue                                                                                  | [.github/workflows/stale-branches.yml](../.github/workflows/stale-branches.yml), [stale-branches.mjs](../.github/scripts/stale-branches.mjs) |
| Dependency updates    | Weekly Monday                                                                           | Grouped `npm` PRs (`angular-and-build`, `test-and-dev-tooling`, ignoring `@angular/*` majors) and grouped `github-actions` PRs                                                                                      | [.github/dependabot.yml](../.github/dependabot.yml)                                                                                          |
| Security audit        | Weekly Monday 09:00 UTC & `workflow_dispatch`                                           | Runs `npm audit --audit-level=high --json` and syncs `[Gate]` issue                                                                                                                                                 | [.github/workflows/npm-audit.yml](../.github/workflows/npm-audit.yml)                                                                        |
| Docs & skills drift   | Monthly 1st 09:00 UTC & `workflow_dispatch`                                             | Runs `npx -y skills check` against `skills-lock.json` and checks internal relative markdown links across root `*.md` and `docs/**/*.md` (local link check: `node .github/scripts/check-doc-drift.mjs --links-only`) | [.github/workflows/doc-drift.yml](../.github/workflows/doc-drift.yml), [check-doc-drift.mjs](../.github/scripts/check-doc-drift.mjs)         |

### Unified `[Gate]` Issue Contract

All automated human-attention gates share the contract implemented in [maintenance-gate.mjs](../.github/scripts/maintenance-gate.mjs):

- **Labels & assignment:** `needs-human` + `maintenance`, unassigned.
- **Title:** `[Gate] <workflow>: <short summary>` (or `[Gate] Retro: PR #<N> — <PR title>`).
- **Deduplication marker:** `<!-- maintenance-gate:<id> -->` at the top of the issue body (`stale-branches`, `npm-audit`, `doc-drift`, `retro-pr-<N>`).
- **Body sections:** `## Summary` (trigger, last-checked timestamp, run/PR link), `## Proposed Actions` (severity-ordered `critical` → `high` → `medium` → `low` → `info` `- [ ]` checklist), and `## Handling` (`completed` vs `not_planned` dismissal).
- **Lifecycle:** Rolling scheduled gates (`stale-branches`, `npm-audit`, `doc-drift`) update in-place and auto-close when cleared; per-PR `/retro` gates update in-place and are **human-only close** (`autoClose: false`).

### Permanent `research/*` Branches

Remote `research/*` branches are permanent reference artifacts. `stale-branches.mjs` excludes `origin/research/*` from stale-branch reports, and `scripts/git-cleanup.mjs` only deletes a local `research/*` branch when it is already reachable from `origin/research/*`.

## 6. Versioning & Releases

- **Automatic version bumps on `main`:** [.github/workflows/version-bump.yml](../.github/workflows/version-bump.yml) runs on pushes to `main` (skipping `[skip ci]`, `github-actions[bot]`, and `dependabot[bot]`). It infers the semver bump from Conventional Commits (`!:` or `BREAKING CHANGE:` → `major`; `feat:` → `minor`, even in `0.x`; `fix:` / `perf:` / `refactor:` → `patch`), runs `commit-and-tag-version --skip.tag` using [.versionrc.json](../.versionrc.json) to update `package.json` and [CHANGELOG.md](../CHANGELOG.md), and pushes `chore(release): <version> [skip ci]` to `main`. Use `refactor:` rather than `!:` / `BREAKING CHANGE:` for internal `@microtools/*` workspace refactors unless an intentional major version bump is desired.
- **Manual GitHub Releases:** [.github/workflows/release.yml](../.github/workflows/release.yml) triggers when a `v*` tag is pushed (`git tag vX.Y.Z && git push origin vX.Y.Z`). It extracts the matching [CHANGELOG.md](../CHANGELOG.md) section for the release notes, falling back to GitHub's `--generate-notes` if no matching section exists.
