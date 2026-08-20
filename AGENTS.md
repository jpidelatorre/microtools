# Microtools Agent Rules

## Git Guidelines

- Always use Conventional Commits

## Markdown Guidelines

- Always surround headings (`#`, `##`, `###`), fenced code blocks (` ``` `), lists (`-`, `1.`), and tables with blank lines above and below.
- Always specify an explicit language identifier for fenced code blocks. Default to `text` when no language applies.
- Always use Mermaid diagrams (` ```mermaid `) for diagrams, workflows, and system architectures instead of plain text/ASCII art diagrams.
- Avoid emojis in headings. Keep all headings text-only.

## Agent skills

### Issue tracker

- Issues and specs live in GitHub Issues. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context repo documentation layout. See `docs/agents/domain.md`.

### Angular Development

- Always use the `angular-developer` and `angular-new-app` skills (via Angular CLI and Angular CLI MCP Server) for scaffolding and generating Angular applications, libraries, components, services, and configuration files rather than creating project structure manually from scratch.

## Workflow

- Before starting new work:
  1. Create commits for uncommitted changes, unless explicitly asked otherwise
  2. Create a ticket in the issue tracker explaining the work you are about to do
- Close the ticket when the work is completed
