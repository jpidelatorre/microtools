# Microtools Agent Rules

## Agent skills

### Issue tracker

- Issues and specs live in GitHub Issues. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context repo documentation layout. See `docs/agents/domain.md`.

### Angular Development

- Always use the `angular-new-app` skill for scaffolding and generating Angular applications, libraries, components, services, and configuration files.
- Always use the `angular-developer` skill when writing Angular code.
- Never use Tailwind or any other CSS framework when writing Angular code. Only use component-level styles (CSS).

### Toolchain & workflows

- **Toolchain & maintenance:** See `docs/toolchain.md` when running builds/tests, configuring libraries/CI, handling `[Gate]` issues, or cutting releases.
- **Wayfinder tracking & PR delivery:** Always track planned work as a GitHub `wayfinder:map` issue with linked `wayfinder:task` sub-issues (even for single-session efforts), execute on a dedicated branch off `main`, close tickets as slices complete, and finish with a PR against `main`.
- **Branch isolation:** Always create a fresh branch off `main` for each effort and keep unrelated changes on separate branches/PRs.
- **PR format:** Use the `pr` skill template (`Summary`, `Evidence`, `Merge Danger`) for every PR body, including PRs opened outside `/post-work`.
- **Shipping a branch:** Run `/post-work` (`.agents/skills/post-work/SKILL.md`) when a feature branch is ready for verification, code review, Draft PR, and `/retro`.

### /improve-codebase-architecture

- Add a dark mode switch when building the resulting HTML report.
