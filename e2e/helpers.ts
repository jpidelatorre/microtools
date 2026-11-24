import { expect, Page } from '@playwright/test';

export interface ErrorTracker {
  pageErrors: string[];
  workerErrors: string[];
  assertNoErrors: () => void;
}

/**
 * Attaches listeners to fail tests if any uncaught `pageerror` or Monaco Web Worker
 * load/runtime errors occur during a test.
 */
export function attachErrorTrackers(page: Page): ErrorTracker {
  const pageErrors: string[] = [];
  const workerErrors: string[] = [];

  page.on('pageerror', (err) => {
    pageErrors.push(err.message || String(err));
  });

  page.on('requestfailed', (req) => {
    const url = req.url();
    if (url.includes('codicon.ttf')) {
      return;
    }
    if (url.includes('worker') || url.includes('monaco')) {
      workerErrors.push(`Request failed: ${url} (${req.failure()?.errorText ?? 'unknown'})`);
    }
  });

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (text.includes('status of 403') && msg.location().url?.includes('codicon.ttf')) {
        return;
      }
      if (
        text.includes('worker') ||
        text.includes('Worker') ||
        text.includes('MonacoLoaderService') ||
        (text.includes('Failed to load') && !text.includes('403'))
      ) {
        workerErrors.push(`Console error: ${text}`);
      }
    }
  });

  return {
    pageErrors,
    workerErrors,
    assertNoErrors: () => {
      expect(pageErrors, `Unexpected pageerror(s): ${pageErrors.join(' | ')}`).toEqual([]);
      expect(workerErrors, `Unexpected worker error(s): ${workerErrors.join(' | ')}`).toEqual([]);
    },
  };
}
