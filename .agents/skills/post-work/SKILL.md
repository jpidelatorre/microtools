---
name: post-work
description: Run the 5-step post-work handoff—pre-flight, local verification, code review, Draft PR, and non-interactive /retro + doc-sync issue gate. Use when a feature branch is ready to ship.
---

Fixed 5-step handoff from a finished feature branch to a Draft PR and optional human-attention `/retro` gate issue. Steps 1–3 enforce a strict halt before any remote push; Steps 4–5 are idempotent on re-run.

## Steps

Execute in order. Complete each step's criterion before advancing; on any halt condition, stop immediately and report what failed.

### 1. Pre-flight

Verify the local git state is ready to ship:

1. Current branch is not `main` (`git branch --show-current`).
2. Working tree is clean (`git status --porcelain` is empty).
3. At least one commit exists ahead of `main` (`git rev-list --count main..HEAD`).

**Halt** if on `main`, if uncommitted changes exist, or if zero commits are ahead of `main`.

### 2. Local verification

Run the full local check suite:

1. `npm run typecheck`
2. `npm run build`
3. `npm test`
4. Inspect `git diff --name-only main...HEAD`. When any changed path is under `projects/microtools-app/`, `projects/ui/`, `projects/tools/`, or `e2e/`, also run `npm run test:e2e`.

**Halt** on any failure. Fix locally before re-running `/post-work`.

### 3. Code review

Run `/code-review` against `main`.

**Halt** if any blocking findings are reported. Address them locally and re-run `/post-work` from Step 1.

### 4. Draft PR

Push the branch and open or update the Draft PR:

1. Push the branch (`git push -u origin <branch>`).
2. Check for an existing PR on `<branch>` (`gh pr view --json number,url,body`):
   - **No PR exists**: open a **Draft PR** (`gh pr create --draft`) using the `/pr` skill template (`## Summary`, `## Evidence`, `## Merge Danger`).
   - **PR already exists**: update its `## Evidence` section in-place (`gh pr edit`) with the latest Step 2 verification results. If `gh pr edit` fails on GitHub's deprecated Projects (classic) GraphQL `projectCards` field, fall back to `gh api -X PATCH repos/<owner>/<repo>/pulls/<N> -f body="..."` (or `-F body=@<file>`).

**Done when** the branch is pushed and the Draft PR URL and number `<N>` are known.

### 5. Non-interactive `/retro` + doc-sync → Issue gate

Run `/retro` analysis over the session and branch non-interactively, and check doc-sync across `CONTEXT.md`, `CODING_STANDARDS.md`, `ROADMAP.md`, and `docs/toolchain.md`. Keep the feature branch clean of steering edits—captured findings go into a gate issue for a separate follow-up PR.

- **Zero actionable findings**: open no gate issue.
- **Actionable findings exist**: upsert **one** human-attention gate issue for PR `#<N>` (via `.github/scripts/maintenance-gate.mjs` with `autoClose: false`, or `gh` CLI matching the same `#109` contract):
  - **Marker**: `<!-- maintenance-gate:retro-pr-<N> -->` at the top of the body (match open `maintenance` issues by this marker and update in-place on re-run).
  - **Title**: `[Gate] Retro: PR #<N> — <PR title>`
  - **Labels**: `needs-human`, `maintenance`
  - **Assignee**: unassigned
  - **Lifecycle**: human-only close (never auto-closed)
  - **Body sections**:
    - `## Summary` — trigger, last-checked timestamp, and PR link (`#<N>` / URL)
    - `## Proposed Actions` — severity-ordered (`critical`, `high`, `medium`, `low`, `info`) `- [ ]` checklist of proposed steering or doc-sync edits
    - `## Handling` — close as `completed` after acting in a follow-up PR, or `not_planned` to dismiss; include the architecture reminder below if `projects/` changed
  - **Link in PR**: append or update a link to the gate issue in the Draft PR body.

## Architecture reminder

Check `git diff --name-only main...HEAD -- projects/`. When any file under `projects/` changed on the branch, append this one-line reminder at the end of `/post-work`'s final summary **and** inside `## Handling` of any opened retro gate issue:

> Run `/improve-codebase-architecture` locally to review architectural drift from the `projects/` changes on this branch.

Skip this reminder when `projects/` is untouched.
