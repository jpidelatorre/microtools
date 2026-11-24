import type * as MonacoType from 'monaco-editor';

export interface DiffMetrics {
  added: number;
  removed: number;
  changesCount: number;
}

/**
 * Computes added/removed line counts and change block count from Monaco line changes.
 */
export function computeDiffMetrics(
  changes: readonly MonacoType.editor.ILineChange[]
): DiffMetrics {
  let added = 0;
  let removed = 0;

  for (const change of changes) {
    if (
      change.originalEndLineNumber >= change.originalStartLineNumber &&
      change.originalStartLineNumber > 0
    ) {
      removed += change.originalEndLineNumber - change.originalStartLineNumber + 1;
    }
    if (
      change.modifiedEndLineNumber >= change.modifiedStartLineNumber &&
      change.modifiedStartLineNumber > 0
    ) {
      added += change.modifiedEndLineNumber - change.modifiedStartLineNumber + 1;
    }
  }

  return {
    added,
    removed,
    changesCount: changes.length,
  };
}
