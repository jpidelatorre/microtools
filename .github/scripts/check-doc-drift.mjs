import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createGitHubClient, syncGateIssue } from './maintenance-gate.mjs';

const EXTERNAL_SCHEME_RE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;
const FENCED_CODE_RE = /(^|\n)[ \t]*(```|~~~)[\s\S]*?\n[ \t]*\2[ \t]*(?=\n|$)/g;
const INLINE_CODE_RE = /`[^`\n]+`/g;
const MARKDOWN_LINK_RE = /!?\[[^\]]*\]\(([^)]+)\)/g;

/**
 * Extract internal relative markdown link targets, ignoring external URLs,
 * anchor-only links, and links inside code blocks or inline code spans.
 */
export function extractRelativeMarkdownLinks(markdown) {
  const withoutFences = markdown.replace(FENCED_CODE_RE, '\n');
  const sanitized = withoutFences.replace(INLINE_CODE_RE, '');

  const links = [];
  for (const match of sanitized.matchAll(MARKDOWN_LINK_RE)) {
    let raw = match[1].trim();
    if (!raw) {
      continue;
    }

    if (raw.startsWith('<') && raw.includes('>')) {
      raw = raw.slice(1, raw.indexOf('>')).trim();
    } else {
      raw = raw.split(/\s+/)[0];
    }

    if (!raw || raw.startsWith('#') || EXTERNAL_SCHEME_RE.test(raw)) {
      continue;
    }

    const pathPart = raw.split('#')[0].split('?')[0];
    if (!pathPart) {
      continue;
    }

    links.push({ target: raw, pathPart });
  }

  return links;
}

function collectDocsMarkdownFiles(dir) {
  const results = [];
  if (!existsSync(dir)) {
    return results;
  }
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectDocsMarkdownFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      results.push(fullPath);
    }
  }
  return results;
}

/**
 * Collect root markdown files and nested markdown files under `docs/`.
 */
export function collectTargetMarkdownFiles(rootDir) {
  const files = [];
  for (const entry of readdirSync(rootDir, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith('.md')) {
      files.push(join(rootDir, entry.name));
    }
  }
  files.push(...collectDocsMarkdownFiles(join(rootDir, 'docs')));
  return files.sort();
}

/**
 * Validate internal relative markdown links across root markdown files and `docs/`.
 */
export function findBrokenMarkdownLinks({ rootDir = process.cwd(), files } = {}) {
  const targetFiles = files ?? collectTargetMarkdownFiles(rootDir);
  const broken = [];

  for (const absFile of targetFiles) {
    const content = readFileSync(absFile, 'utf8');
    const relFile = relative(rootDir, absFile).replaceAll('\\', '/');
    const fileDir = dirname(absFile);

    for (const { target, pathPart } of extractRelativeMarkdownLinks(content)) {
      const resolvedPath = pathPart.startsWith('/')
        ? resolve(rootDir, pathPart.slice(1))
        : resolve(fileDir, pathPart);

      if (!existsSync(resolvedPath)) {
        broken.push({ file: relFile, target, resolvedPath });
      }
    }
  }

  return broken;
}

/**
 * Parse `npx skills check` output into structured drift findings.
 */
export function parseSkillsCheckOutput(output = '') {
  const findings = [];
  let inDeletedSection = false;

  for (const rawLine of output.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) {
      inDeletedSection = false;
      continue;
    }

    if (line.startsWith('Warning:') && line.includes('deleted upstream')) {
      inDeletedSection = true;
      continue;
    }

    if (inDeletedSection && line.startsWith('• ')) {
      findings.push({ name: line.slice(2).trim(), kind: 'deleted-upstream' });
      continue;
    }

    inDeletedSection = false;

    const updateMatch = line.match(/^↑\s+(\S+)\s+has an update$/);
    if (updateMatch) {
      findings.push({ name: updateMatch[1], kind: 'update' });
      continue;
    }

    const localMatch = line.match(/^✎\s+(\S+)\s+has local changes$/);
    if (localMatch) {
      findings.push({ name: localMatch[1], kind: 'local-changes' });
    }
  }

  return findings;
}

const KIND_ORDER = {
  'deleted-upstream': 0,
  update: 1,
  'local-changes': 2,
};

/**
 * Convert broken markdown links and skill drift findings into #109 gate actions.
 */
export function buildDocDriftActions({ brokenLinks = [], skillFindings = [] } = {}) {
  const linkActions = brokenLinks.map(({ file, target }) => ({
    severity: 'high',
    text: `Fix broken relative link in \`${file}\`: \`${target}\``,
  }));

  const sortedSkills = [...skillFindings].sort(
    (a, b) => (KIND_ORDER[a.kind] ?? 9) - (KIND_ORDER[b.kind] ?? 9),
  );

  const skillActions = sortedSkills.map(({ name, kind }) => {
    if (kind === 'deleted-upstream') {
      return {
        severity: 'medium',
        text: `Review deleted upstream skill \`${name}\` in \`skills-lock.json\``,
      };
    }
    if (kind === 'update') {
      return {
        severity: 'low',
        text: `Update skill \`${name}\` (\`npx skills update\`)`,
      };
    }
    return {
      severity: 'low',
      text: `Reconcile local skill drift for \`${name}\` vs \`skills-lock.json\` (\`npx skills install --force\` or refresh lock)`,
    };
  });

  return [...linkActions, ...skillActions];
}

async function runCli() {
  const args = process.argv.slice(2);
  const linksOnly = args.includes('--links-only');
  const syncFlag = args.includes('--sync');
  const skillsIdx = args.indexOf('--skills-output');
  const skillsOutputPath = skillsIdx !== -1 ? args[skillsIdx + 1] : null;

  const brokenLinks = findBrokenMarkdownLinks({ rootDir: process.cwd() });
  const skillFindings =
    !linksOnly && skillsOutputPath && existsSync(skillsOutputPath)
      ? parseSkillsCheckOutput(readFileSync(skillsOutputPath, 'utf8'))
      : [];

  const actions = buildDocDriftActions({ brokenLinks, skillFindings });

  if (syncFlag) {
    const repository = process.env.GITHUB_REPOSITORY ?? '';
    const [owner, repo] = repository.split('/');
    const token = process.env.GITHUB_TOKEN ?? '';
    const client = createGitHubClient({ token, owner, repo });

    const summary =
      actions.length > 0
        ? `Detected ${brokenLinks.length} broken internal markdown link(s) and ${skillFindings.length} skill drift item(s).`
        : 'No broken internal markdown links or skill drift detected.';

    const result = await syncGateIssue(client, {
      id: 'doc-drift',
      title: '[Gate] Docs & skills drift',
      trigger: 'Monthly scheduled documentation and skills drift check',
      runUrl: process.env.RUN_URL,
      summary,
      actions,
    });
    process.stdout.write(`${JSON.stringify({ brokenLinks, skillFindings, gate: result })}\n`);
    return;
  }

  process.stdout.write(`${JSON.stringify({ brokenLinks, skillFindings, actions }, null, 2)}\n`);
  if (brokenLinks.length > 0) {
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
