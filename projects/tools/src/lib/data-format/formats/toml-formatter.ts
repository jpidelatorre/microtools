/**
 * String- and comment-aware TOML 1.0 / 1.1 formatter and minifier.
 */

interface TomlStatement {
  kind: 'blank' | 'comment' | 'header' | 'kv';
  raw: string;
  key?: string;
  value?: string;
  comment?: string;
}

/**
 * Advances `pos` past a TOML string literal starting at `src[pos]` (`"` or `'`).
 * Handles basic (`"`), literal (`'`), multiline basic (`"""`), and multiline literal (`'''`).
 */
function scanStringEnd(src: string, start: number): number {
  const quote = src[start];
  const isMultiline = src.slice(start, start + 3) === quote.repeat(3);
  const delimLen = isMultiline ? 3 : 1;
  let i = start + delimLen;

  // TOML trims an immediate newline right after opening multiline delimiter, which is still inside the string.
  while (i < src.length) {
    if (quote === '"' && src[i] === '\\') {
      i += 2;
      continue;
    }
    if (isMultiline) {
      if (src.slice(i, i + 3) === quote.repeat(3)) {
        // Consume up to 2 extra quotes if present at end of multiline string (e.g. """foo""""")
        let end = i + 3;
        while (end < src.length && src[end] === quote && end - (i + 3) < 2) {
          end++;
        }
        return end;
      }
      i++;
    } else {
      if (src[i] === quote) {
        return i + 1;
      }
      if (src[i] === '\n' || src[i] === '\r') {
        return i;
      }
      i++;
    }
  }

  return src.length;
}

/**
 * Finds the index of `#` starting a comment on the current slice, ignoring `#` inside strings.
 * Returns -1 if no comment is found.
 */
function findCommentStart(src: string, from = 0): number {
  let i = from;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '"' || ch === "'") {
      i = scanStringEnd(src, i);
      continue;
    }
    if (ch === '#') {
      return i;
    }
    i++;
  }
  return -1;
}

/**
 * Splits `src` into top-level TOML statements while respecting multiline strings,
 * multiline arrays, and TOML 1.1 multiline inline tables.
 */
function parseStatements(src: string): TomlStatement[] {
  const normalized = src.replace(/\r\n/g, '\n');
  const statements: TomlStatement[] = [];
  let i = 0;

  while (i < normalized.length) {
    // Skip leading spaces/tabs on line
    let lineStart = i;
    while (i < normalized.length && (normalized[i] === ' ' || normalized[i] === '\t')) {
      i++;
    }

    if (i >= normalized.length) {
      break;
    }

    if (normalized[i] === '\n') {
      statements.push({ kind: 'blank', raw: '' });
      i++;
      continue;
    }

    // Full-line comment
    if (normalized[i] === '#') {
      const nl = normalized.indexOf('\n', i);
      const end = nl === -1 ? normalized.length : nl;
      statements.push({ kind: 'comment', raw: normalized.slice(i, end).trimEnd() });
      i = nl === -1 ? normalized.length : nl + 1;
      continue;
    }

    // Table header: [table] or [[array]]
    if (normalized[i] === '[') {
      const nl = normalized.indexOf('\n', i);
      const end = nl === -1 ? normalized.length : nl;
      const line = normalized.slice(i, end);
      const commentIdx = findCommentStart(line);
      const headerPart = (commentIdx === -1 ? line : line.slice(0, commentIdx)).trim();
      const commentPart = commentIdx === -1 ? undefined : line.slice(commentIdx).trimEnd();
      statements.push({ kind: 'header', raw: headerPart, comment: commentPart });
      i = nl === -1 ? normalized.length : nl + 1;
      continue;
    }

    // Key-value pair: scan until newline at bracket/brace depth 0 and outside strings
    const stmtStart = i;
    let depth = 0;
    let eqIdx = -1;
    let commentStart = -1;

    while (i < normalized.length) {
      const ch = normalized[i];
      if (ch === '"' || ch === "'") {
        i = scanStringEnd(normalized, i);
        continue;
      }
      if (ch === '#') {
        const nl = normalized.indexOf('\n', i);
        const lineEnd = nl === -1 ? normalized.length : nl;
        if (depth === 0) {
          commentStart = i;
          i = lineEnd;
          break;
        }
        // Comment inside multiline array/inline-table: skip to end of line
        i = lineEnd;
        continue;
      }
      if (ch === '{' || ch === '[') {
        depth++;
        i++;
        continue;
      }
      if (ch === '}' || ch === ']') {
        if (depth > 0) depth--;
        i++;
        continue;
      }
      if (ch === '=' && depth === 0 && eqIdx === -1) {
        eqIdx = i;
        i++;
        continue;
      }
      if (ch === '\n' && depth === 0) {
        break;
      }
      i++;
    }

    const stmtEnd = i;
    if (i < normalized.length && normalized[i] === '\n') {
      i++;
    }

    if (eqIdx !== -1) {
      const key = normalized.slice(stmtStart, eqIdx).trim();
      const valueEnd = commentStart !== -1 ? commentStart : stmtEnd;
      const value = normalized.slice(eqIdx + 1, valueEnd).trim();
      const comment =
        commentStart !== -1 ? normalized.slice(commentStart, stmtEnd).trimEnd() : undefined;
      statements.push({
        kind: 'kv',
        raw: normalized.slice(lineStart, stmtEnd),
        key,
        value,
        comment,
      });
    } else {
      const raw = normalized.slice(stmtStart, stmtEnd).trim();
      if (raw) {
        statements.push({ kind: 'kv', raw });
      }
    }
  }

  return statements;
}

/**
 * Splits a comma-separated list inside `[...]` or `{...}` at top level,
 * ignoring commas inside strings, nested brackets/braces, and `#` comments.
 */
function splitTopLevelItems(inner: string): string[] {
  const items: string[] = [];
  let i = 0;
  let depth = 0;
  let itemStart = 0;

  while (i < inner.length) {
    const ch = inner[i];
    if (ch === '"' || ch === "'") {
      i = scanStringEnd(inner, i);
      continue;
    }
    if (ch === '#') {
      const nl = inner.indexOf('\n', i);
      i = nl === -1 ? inner.length : nl + 1;
      continue;
    }
    if (ch === '{' || ch === '[') {
      depth++;
      i++;
      continue;
    }
    if (ch === '}' || ch === ']') {
      if (depth > 0) depth--;
      i++;
      continue;
    }
    if (ch === ',' && depth === 0) {
      const part = stripCommentsOutsideStrings(inner.slice(itemStart, i)).trim();
      if (part) items.push(part);
      itemStart = i + 1;
    }
    i++;
  }

  const tail = stripCommentsOutsideStrings(inner.slice(itemStart)).trim();
  if (tail) items.push(tail);
  return items;
}

function stripCommentsOutsideStrings(text: string): string {
  let out = '';
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '"' || ch === "'") {
      const end = scanStringEnd(text, i);
      out += text.slice(i, end);
      i = end;
      continue;
    }
    if (ch === '#') {
      const nl = text.indexOf('\n', i);
      if (nl === -1) break;
      i = nl + 1;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function splitKeyValue(entry: string): [string, string] | null {
  let i = 0;
  let depth = 0;
  while (i < entry.length) {
    const ch = entry[i];
    if (ch === '"' || ch === "'") {
      i = scanStringEnd(entry, i);
      continue;
    }
    if (ch === '{' || ch === '[') {
      depth++;
      i++;
      continue;
    }
    if (ch === '}' || ch === ']') {
      if (depth > 0) depth--;
      i++;
      continue;
    }
    if (ch === '=' && depth === 0) {
      return [entry.slice(0, i).trim(), entry.slice(i + 1).trim()];
    }
    i++;
  }
  return null;
}

function formatValue(val: string, indentSize: number, depth: number): string {
  const trimmed = val.trim();
  if (!trimmed) return trimmed;

  // String literal — keep exact
  if (trimmed.startsWith('"') || trimmed.startsWith("'")) {
    return trimmed;
  }

  // Inline table: expand across indented lines (TOML 1.1)
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return '{}';
    const entries = splitTopLevelItems(inner);
    if (entries.length === 0) return '{}';

    const childIndent = ' '.repeat(indentSize * (depth + 1));
    const closeIndent = ' '.repeat(indentSize * depth);
    const lines = entries.map((entry) => {
      const kv = splitKeyValue(entry);
      if (!kv) return `${childIndent}${entry},`;
      const [k, v] = kv;
      return `${childIndent}${k} = ${formatValue(v, indentSize, depth + 1)},`;
    });
    return `{\n${lines.join('\n')}\n${closeIndent}}`;
  }

  // Array
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return '[]';
    const items = splitTopLevelItems(inner);
    const formattedItems = items.map((item) => formatValue(item, indentSize, depth + 1));
    const hasMultiline = formattedItems.some((item) => item.includes('\n'));
    if (!hasMultiline) {
      return `[${formattedItems.join(', ')}]`;
    }
    const childIndent = ' '.repeat(indentSize * (depth + 1));
    const closeIndent = ' '.repeat(indentSize * depth);
    return `[\n${formattedItems.map((item) => `${childIndent}${item},`).join('\n')}\n${closeIndent}]`;
  }

  return trimmed;
}

function minifyValue(val: string): string {
  const trimmed = val.trim();
  if (!trimmed) return trimmed;

  if (trimmed.startsWith('"') || trimmed.startsWith("'")) {
    return trimmed;
  }

  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return '{}';
    const entries = splitTopLevelItems(inner);
    const compacted = entries.map((entry) => {
      const kv = splitKeyValue(entry);
      if (!kv) return entry;
      return `${kv[0]}=${minifyValue(kv[1])}`;
    });
    return `{${compacted.join(',')}}`;
  }

  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return '[]';
    const items = splitTopLevelItems(inner);
    return `[${items.map((item) => minifyValue(item)).join(',')}]`;
  }

  return trimmed;
}

/**
 * Formats a TOML 1.0/1.1 document: normalizes spacing around `=`, brackets, and commas,
 * inserts blank lines before `[table]` and `[[array]]` headers, and expands inline tables
 * into indented multiline blocks while preserving `#` comments and key order.
 */
export function formatTomlSource(source: string, indentSize = 2): string {
  const statements = parseStatements(source);
  const lines: string[] = [];

  for (const stmt of statements) {
    if (stmt.kind === 'blank') {
      if (lines.length > 0 && lines[lines.length - 1] !== '') {
        lines.push('');
      }
      continue;
    }

    if (stmt.kind === 'comment') {
      lines.push(stmt.raw);
      continue;
    }

    if (stmt.kind === 'header') {
      if (
        lines.length > 0 &&
        lines[lines.length - 1] !== '' &&
        !lines[lines.length - 1].startsWith('#')
      ) {
        lines.push('');
      }
      const suffix = stmt.comment ? ` ${stmt.comment}` : '';
      lines.push(`${stmt.raw}${suffix}`);
      continue;
    }

    if (stmt.kind === 'kv') {
      if (stmt.key !== undefined && stmt.value !== undefined) {
        const formattedVal = formatValue(stmt.value, indentSize, 0);
        const suffix = stmt.comment ? ` ${stmt.comment}` : '';
        lines.push(`${stmt.key} = ${formattedVal}${suffix}`);
      } else {
        lines.push(stmt.raw);
      }
    }
  }

  while (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }

  return lines.join('\n');
}

/**
 * Minifies a TOML 1.0/1.1 document: preserves `#` comments, removes blank lines,
 * compacts whitespace around `=`, brackets, and commas, and collapses multiline inline tables.
 */
export function minifyTomlSource(source: string): string {
  const statements = parseStatements(source);
  const lines: string[] = [];

  for (const stmt of statements) {
    if (stmt.kind === 'blank') {
      continue;
    }
    if (stmt.kind === 'comment') {
      lines.push(stmt.raw);
      continue;
    }
    if (stmt.kind === 'header') {
      const suffix = stmt.comment ? ` ${stmt.comment}` : '';
      lines.push(`${stmt.raw}${suffix}`);
      continue;
    }
    if (stmt.kind === 'kv') {
      if (stmt.key !== undefined && stmt.value !== undefined) {
        const compacted = minifyValue(stmt.value);
        const suffix = stmt.comment ? ` ${stmt.comment}` : '';
        lines.push(`${stmt.key}=${compacted}${suffix}`);
      } else {
        lines.push(stmt.raw);
      }
    }
  }

  return lines.join('\n');
}
