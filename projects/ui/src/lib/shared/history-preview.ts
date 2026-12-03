import { ToolHistoryEntry } from '@microtools/core';

/**
 * Formats a single-line preview string from the first non-empty string input
 * in a tool history entry, truncated to `maxLength` characters.
 */
export function formatHistoryPreview(
  entry: ToolHistoryEntry,
  maxLength: number,
  fallback: string,
): string {
  for (const val of Object.values(entry.inputs ?? {})) {
    if (typeof val === 'string' && val.trim().length > 0) {
      const singleLine = val.trim().replace(/\s+/g, ' ');
      return singleLine.length > maxLength ? `${singleLine.slice(0, maxLength)}…` : singleLine;
    }
  }
  return fallback;
}
