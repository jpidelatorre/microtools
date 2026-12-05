import { PersistedTabState } from './storage.service';

/**
 * Formats a single-line preview string from the first non-empty string input
 * in a persisted tab state, truncated to `maxLength` characters.
 */
export function formatHistoryPreview(
  entry: Pick<PersistedTabState, 'values'>,
  maxLength: number,
  fallback: string,
): string {
  for (const val of Object.values(entry.values ?? {})) {
    if (typeof val === 'string' && val.trim().length > 0) {
      const singleLine = val.trim().replace(/\s+/g, ' ');
      return singleLine.length > maxLength ? `${singleLine.slice(0, maxLength)}…` : singleLine;
    }
  }
  return fallback;
}
