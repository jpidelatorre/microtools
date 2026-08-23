import { diffLines, Change, createTwoFilesPatch } from 'diff';

export interface DiffFilterOptions {
  ignoreWhitespace?: boolean;
  ignoreCase?: boolean;
  trimLines?: boolean;
  ignoreEmptyLines?: boolean;
}

export interface UnifiedPatchOptions extends DiffFilterOptions {
  oldFileName?: string;
  newFileName?: string;
  oldHeader?: string;
  newHeader?: string;
  context?: number;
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

/**
 * Generates a standard GNU unified diff patch string.
 */
export function generateUnifiedPatch(
  original: string,
  modified: string,
  options: UnifiedPatchOptions = {}
): string {
  const filteredOriginal = preprocessText(original ?? '', options);
  const filteredModified = preprocessText(modified ?? '', options);

  const oldFileName = options.oldFileName ?? 'original';
  const newFileName = options.newFileName ?? 'modified';
  const oldHeader = options.oldHeader ?? '';
  const newHeader = options.newHeader ?? '';
  const context = options.context ?? 3;

  return createTwoFilesPatch(
    oldFileName,
    newFileName,
    filteredOriginal,
    filteredModified,
    oldHeader,
    newHeader,
    { context }
  );
}

/**
 * Triggers a client-side download of the patch file.
 */
export function downloadPatchFile(
  patchText: string,
  fileName = 'changes.patch'
): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  try {
    const blob = new Blob([patchText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 100);
    return true;
  } catch (err) {
    console.warn('Failed to download patch file:', err);
    return false;
  }
}

/**
 * Copies the unified diff patch string to clipboard.
 */
export async function copyPatchToClipboard(patchText: string): Promise<boolean> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(patchText);
      return true;
    } catch {
      // Fall through to fallback
    }
  }

  if (typeof document !== 'undefined' && typeof (document as any).execCommand === 'function') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = patchText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const success = (document as any).execCommand('copy');
      document.body.removeChild(textarea);
      return Boolean(success);
    } catch (err) {
      console.warn('Failed to copy patch to clipboard:', err);
      return false;
    }
  }

  return false;
}
