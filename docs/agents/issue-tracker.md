# Issue tracker: GitHub

Issues and specs for this repo live as GitHub issues. Use the `github-mcp-server` MCP tools for all operations.

> **Fallback (`gh` CLI):** If `github-mcp-server` is not attached in your environment, use the `gh` CLI (`gh issue view`, `gh issue list`, `gh issue create`, `gh issue comment`, `gh issue close`, `gh api`) instead of failing on missing MCP tools. If `gh pr edit` fails on GitHub's deprecated Projects (classic) GraphQL `projectCards` field, fall back to `gh api -X PATCH repos/<owner>/<repo>/pulls/<N> -f body="..."` (or `-F body=@<file>`).

Infer `owner` and `repo` from `git remote -v` or workspace context (e.g., `owner: "jpidelatorre"`, `repo: "microtools"`).

## Conventions

- **Create an issue**: Call `issue_write` with `method: "create"`, `owner`, `repo`, `title`, `body`, and optional `labels` / `assignees`.
- **Read an issue**: Call `issue_read` with `method: "get"`, `owner`, `repo`, `issue_number`. Call `issue_read` with `method: "get_comments"` to retrieve comments.
- **List issues**: Call `list_issues` with `owner`, `repo`, `state: "OPEN"`, and optional `labels` / `fields` (`["number", "title", "body", "labels", "comments", "state"]`). Use `search_issues` when targeted keyword queries or complex criteria are required.
- **Comment on an issue**: Call `add_issue_comment` with `owner`, `repo`, `issue_number`, `body`.
- **Apply / remove labels or update details**: Call `issue_write` with `method: "update"`, `owner`, `repo`, `issue_number`, and updated `labels`, `title`, `body`, or `assignees`.
- **Close an issue**: Call `issue_write` with `method: "update"`, `owner`, `repo`, `issue_number`, `state: "closed"`, and `state_reason: "completed"` (or `"not_planned"` / `"duplicate"`).

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as feature requests; `/triage` reads this flag.)_

When set to `yes`, PRs run through the same labels and states as issues, using GitHub MCP tools:

- **Read a PR**: Call `pull_request_read` with `method: "get"` (and `method: "get_diff"` for the diff, or `method: "get_comments"` for discussion comments).
- **List external PRs for triage**: Call `list_pull_requests` with `owner`, `repo`, `state: "open"`, `fields: ["number", "title", "body", "labels", "user", "comments"]`. Keep only contributors outside the core team.
- **Comment on a PR**: Call `add_issue_comment` with `owner`, `repo`, `issue_number: <pr_number>`, `body`.
- **Close or update a PR**: Call `update_pull_request` with `owner`, `repo`, `pullNumber`, `state: "closed"`.

GitHub shares one number space across issues and PRs. If unsure whether `#42` is a PR or an issue, check with `pull_request_read` (`method: "get"`) and fall back to `issue_read` (`method: "get"`).

## When a skill says "publish to the issue tracker"

Create a GitHub issue using `issue_write` (`method: "create"`).

## When a skill says "fetch the relevant ticket"

Read the issue and its discussion using `issue_read` (`method: "get"` and `method: "get_comments"`).

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as tickets.

- **Map**: a single issue labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog body. Call `issue_write` with `method: "create"`, `labels: ["wayfinder:map"]`.
- **Child ticket**: an issue linked to the map as a GitHub sub-issue. Call `issue_write` with `method: "create"`, `labels: ["wayfinder:<type>"]` (`research`/`prototype`/`grilling`/`task`). Link to map via `sub_issue_write` (`method: "add"`, `issue_number: <map_issue_number>`, `sub_issue_id: <child_issue_id>`). Where sub-issues aren't enabled, add the child to a task list in the map body and put `Part of #<map>` at the top of the child body. Once claimed, the ticket is assigned to the driving dev.
- **Blocking**: GitHub's **native issue dependencies** — the canonical, UI-visible representation. Where dependencies aren't available via API, fall back to a `Blocked by: #<n>, #<n>` line at the top of the child body. A ticket is unblocked when every blocker is closed.
- **Frontier query**: list the map's open children (`list_issues` with `state: "OPEN"`, scoped to the map's sub-issues / task list), drop any with an open blocker or an assignee; first in map order wins.
- **Claim**: Call `issue_write` with `method: "update"`, `issue_number: <n>`, `assignees: ["<user>"]` (call `get_me` if needing current username).
- **Resolve**: Call `add_issue_comment` (`issue_number: <n>`, `body: "<answer>"`), then `issue_write` (`issue_number: <n>`, `state: "closed"`, `state_reason: "completed"`), then append a context pointer (gist + link) to the map's Decisions-so-far.
