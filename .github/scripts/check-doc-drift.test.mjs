import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  buildDocDriftActions,
  extractRelativeMarkdownLinks,
  findBrokenMarkdownLinks,
  parseSkillsCheckOutput,
} from './check-doc-drift.mjs';

describe('extractRelativeMarkdownLinks', () => {
  it('extracts internal relative links and ignores external URLs, anchors, and code blocks', () => {
    const md = [
      '# Title',
      '',
      'See [domain](docs/agents/domain.md) and [spec](./specs/01.md#section).',
      'External: [GitHub](https://github.com/jpidelatorre/microtools), [mail](mailto:a@b.com).',
      'Anchor only: [top](#title).',
      'Inline code: `[ignored](missing-inline.md)` should not count.',
      '',
      '```markdown',
      '[ignored-fenced](missing-fenced.md)',
      '```',
    ].join('\n');

    assert.deepEqual(extractRelativeMarkdownLinks(md), [
      { target: 'docs/agents/domain.md', pathPart: 'docs/agents/domain.md' },
      { target: './specs/01.md#section', pathPart: './specs/01.md' },
    ]);
  });
});

describe('findBrokenMarkdownLinks', () => {
  it('detects broken relative links across root .md and docs/**/*.md while ignoring valid ones', () => {
    const dir = mkdtempSync(join(tmpdir(), 'doc-drift-'));
    try {
      mkdirSync(join(dir, 'docs', 'agents'), { recursive: true });
      mkdirSync(join(dir, 'other'), { recursive: true });

      writeFileSync(
        join(dir, 'README.md'),
        'Valid: [Domain](docs/agents/domain.md)\nBroken: [Missing](docs/missing.md)\n',
      );
      writeFileSync(
        join(dir, 'docs', 'agents', 'domain.md'),
        'Back to [README](../../README.md#top)\nBroken: [Nope](../nope.md)\n',
      );
      // Files outside root/*.md and docs/**/*.md should not be scanned
      writeFileSync(join(dir, 'other', 'ignored.md'), '[Broken](does-not-exist.md)\n');

      const broken = findBrokenMarkdownLinks({ rootDir: dir });
      assert.deepEqual(
        broken.map((b) => ({ file: b.file, target: b.target })),
        [
          { file: 'README.md', target: 'docs/missing.md' },
          { file: 'docs/agents/domain.md', target: '../nope.md' },
        ],
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('parseSkillsCheckOutput', () => {
  it('parses upstream updates, deleted skills, and local drift from skills check output', () => {
    const sample = [
      'Checking for skill updates…',
      '↑ angular-developer has an update',
      'Warning: The following skills from microsoft/playwright appear to have been deleted upstream:',
      '  • playwright-triage',
      'Skipping deletion in non-interactive mode.',
      '↑ vitest has an update',
      '✎ angular-developer has local changes',
    ].join('\n');

    assert.deepEqual(parseSkillsCheckOutput(sample), [
      { name: 'angular-developer', kind: 'update' },
      { name: 'playwright-triage', kind: 'deleted-upstream' },
      { name: 'vitest', kind: 'update' },
      { name: 'angular-developer', kind: 'local-changes' },
    ]);
  });
});

describe('buildDocDriftActions', () => {
  it('formats broken links and skill findings into maintenance-gate actions', () => {
    const actions = buildDocDriftActions({
      brokenLinks: [{ file: 'README.md', target: 'docs/missing.md' }],
      skillFindings: [
        { name: 'vitest', kind: 'update' },
        { name: 'playwright-triage', kind: 'deleted-upstream' },
        { name: 'angular-developer', kind: 'local-changes' },
      ],
    });

    assert.deepEqual(actions, [
      {
        severity: 'high',
        text: 'Fix broken relative link in `README.md`: `docs/missing.md`',
      },
      {
        severity: 'medium',
        text: 'Review deleted upstream skill `playwright-triage` in `skills-lock.json`',
      },
      {
        severity: 'low',
        text: 'Update skill `vitest` (`npx skills update`)',
      },
      {
        severity: 'low',
        text: 'Reconcile local skill drift for `angular-developer` vs `skills-lock.json` (`npx skills install --force` or refresh lock)',
      },
    ]);
  });
});
