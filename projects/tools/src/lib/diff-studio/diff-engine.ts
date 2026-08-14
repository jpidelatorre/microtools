import { diffLines, Change } from 'diff';

export interface DiffFilterOptions {
  ignoreWhitespace?: boolean;
  ignoreCase?: boolean;
  trimLines?: boolean;
  ignoreEmptyLines?: boolean;
}

export interface DiffResult {
  filteredOriginal: string;
  filteredModified: string;
  addedCount: number;
  removedCount: number;
  unchangedCount: number;
  similarityPercent: number;
  changes: Change[];
}

export function preprocessText(text: string, options: DiffFilterOptions = {}): string {
  if (!text) return '';

  let lines = text.split(/\r?\n/);

  if (options.trimLines) {
    lines = lines.map((l) => l.trim());
  }

  if (options.ignoreWhitespace) {
    lines = lines.map((l) => l.replace(/[ \t]+/g, ' '));
  }

  if (options.ignoreEmptyLines) {
    lines = lines.filter((l) => l.trim().length > 0);
  }

  let processed = lines.join('\n');

  if (options.ignoreCase) {
    processed = processed.toLowerCase();
  }

  return processed;
}

export function computeDiff(
  original: string,
  modified: string,
  options: DiffFilterOptions = {}
): DiffResult {
  const filteredOriginal = preprocessText(original ?? '', options);
  const filteredModified = preprocessText(modified ?? '', options);

  // If both empty
  if (!filteredOriginal && !filteredModified) {
    return {
      filteredOriginal,
      filteredModified,
      addedCount: 0,
      removedCount: 0,
      unchangedCount: 0,
      similarityPercent: 100,
      changes: [],
    };
  }

  // Ensure trailing newline for standard line diffing
  const origWithNewline = filteredOriginal ? filteredOriginal + '\n' : '';
  const modWithNewline = filteredModified ? filteredModified + '\n' : '';

  const changes = diffLines(origWithNewline, modWithNewline);

  let addedCount = 0;
  let removedCount = 0;
  let unchangedCount = 0;

  for (const change of changes) {
    const lineCount = change.count ?? 0;
    if (change.added) {
      addedCount += lineCount;
    } else if (change.removed) {
      removedCount += lineCount;
    } else {
      unchangedCount += lineCount;
    }
  }

  const totalLines = unchangedCount * 2 + addedCount + removedCount;
  const similarityPercent =
    totalLines === 0
      ? 100
      : Math.round(((unchangedCount * 2) / totalLines) * 100);

  return {
    filteredOriginal,
    filteredModified,
    addedCount,
    removedCount,
    unchangedCount,
    similarityPercent,
    changes,
  };
}
