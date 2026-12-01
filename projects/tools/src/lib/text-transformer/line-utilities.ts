/** Sorts lines ascending (A to Z) using case-insensitive localeCompare. */
export function sortLinesAsc(text: string): string {
  if (!text) return '';
  return text
    .split(/\r?\n/)
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
    .join('\n');
}

/** Sorts lines descending (Z to A) using case-insensitive localeCompare. */
export function sortLinesDesc(text: string): string {
  if (!text) return '';
  return text
    .split(/\r?\n/)
    .sort((a, b) => b.localeCompare(a, undefined, { sensitivity: 'base' }))
    .join('\n');
}

/** Removes duplicate lines while preserving first-occurrence order. */
export function deduplicateLines(text: string): string {
  if (!text) return '';
  const seen = new Set<string>();
  const result: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!seen.has(line)) {
      seen.add(line);
      result.push(line);
    }
  }
  return result.join('\n');
}

/** Removes empty or whitespace-only lines. */
export function removeEmptyLines(text: string): string {
  if (!text) return '';
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '')
    .join('\n');
}

/** Trims leading and trailing whitespace from each line. */
export function trimLines(text: string): string {
  if (!text) return '';
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .join('\n');
}
