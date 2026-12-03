import * as fs from 'node:fs';
import * as path from 'node:path';
import { test, expect } from '@playwright/test';
import { attachErrorTrackers } from './helpers';

test.describe('Offline Smoke & Production Build Artifact Gates', () => {
  test('continues working offline in Diff Studio and Data Format Studio with Status Bar Offline pill', async ({
    page,
    context,
  }) => {
    const errors = attachErrorTrackers(page);
    await page.goto('/');

    // Pre-warm Data Format Studio (including native fallback) while online
    await expect(page.locator('[data-testid="status-network-pill"]')).toContainText('Online');
    await expect(page.locator('[slot="input"] .monaco-editor')).toBeVisible({ timeout: 15000 });
    await page.locator('[data-testid="status-editor-mode-btn"]').click();

    // Switch browser context offline while Data Format Studio is active
    await context.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));

    await expect(page.locator('[data-testid="status-network-pill"]')).toContainText('Offline');

    // Data Format Studio continues converting offline
    await page.locator('[slot="input"] .native-textarea').fill('{"offline": true}');
    await page.locator('[data-testid="status-output-language-btn"]').click();
    await page
      .locator('microtools-language-selector-dialog .lang-item', { hasText: 'YAML' })
      .click();
    await expect(page.locator('[slot="output"] .native-textarea')).toHaveValue(/offline: true/);

    // Reconnect briefly to open Diff Studio (ng serve dev mode does not run SW), then go offline again
    await context.setOffline(false);
    await page.locator('[data-testid="tool-tree-item-diff-studio"]').click();
    await expect(page.locator('.monaco-diff-editor')).toBeVisible({ timeout: 15000 });
    await page.locator('[data-testid="status-editor-mode-btn"]').click();

    await context.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await expect(page.locator('[data-testid="status-network-pill"]')).toContainText('Offline');

    // Diff Studio continues computing diffs offline
    await page.locator('textarea[aria-label="Original text"]').fill('a\nb');
    await page.locator('textarea[aria-label="Modified text"]').fill('a\nc');
    await expect(page.locator('.diff-stats-bar .stat-badge.added')).toContainText('+1 Added');
    await expect(page.locator('.diff-stats-bar .stat-badge.removed')).toContainText('-1 Removed');

    await context.setOffline(false);
    errors.assertNoErrors();
  });

  test('production build emits editor.worker and json.worker in ngsw.json prefetch and excludes papaparse & ts.worker', () => {
    const distBrowser = path.resolve(process.cwd(), 'dist/microtools-app/browser');
    const ngswPath = path.join(distBrowser, 'ngsw.json');

    expect(
      fs.existsSync(ngswPath),
      'Production build output dist/microtools-app/browser/ngsw.json must exist (run npm run build first)',
    ).toBe(true);

    const ngsw = JSON.parse(fs.readFileSync(ngswPath, 'utf-8')) as {
      assetGroups?: Array<{ name: string; installMode: string; urls: string[] }>;
    };

    const appGroup = ngsw.assetGroups?.find((g) => g.name === 'app');
    expect(appGroup).toBeDefined();
    expect(appGroup?.installMode).toBe('prefetch');

    const prefetchedUrls = appGroup?.urls ?? [];
    const browserFiles = fs.readdirSync(distBrowser);

    // Worker chunks emitted in dist/microtools-app/browser and listed in ngsw.json prefetch
    const workerFiles = browserFiles.filter((f) => /^worker-[A-Z0-9]+\.js$/i.test(f));
    expect(workerFiles.length).toBe(2);

    const workerContents = workerFiles.map((f) =>
      fs.readFileSync(path.join(distBrowser, f), 'utf-8'),
    );
    // editor.worker and json.worker must both be present and prefetched
    for (const workerFile of workerFiles) {
      expect(prefetchedUrls).toContain(`/${workerFile}`);
    }
    expect(workerContents.some((c) => c.includes('doValidation') && c.includes('doComplete'))).toBe(
      true,
    );

    // Monaco editor.main.css must be emitted as a static asset and prefetched
    expect(fs.existsSync(path.join(distBrowser, 'assets/monaco/editor.main.css'))).toBe(true);
    expect(prefetchedUrls).toContain('/assets/monaco/editor.main.css');

    // Exclude papaparse and ts.worker from the entire dist/microtools-app/browser directory
    const jsFiles = browserFiles.filter((f) => f.endsWith('.js'));
    for (const jsFile of jsFiles) {
      expect(jsFile.toLowerCase()).not.toContain('papaparse');
      expect(jsFile.toLowerCase()).not.toContain('ts.worker');
    }
    const allContentSample = workerContents.join('\n');
    expect(allContentSample).not.toContain('ts.worker');
    expect(allContentSample).not.toContain('papaparse');
  });
});
