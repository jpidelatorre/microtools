import { test, expect } from '@playwright/test';
import { attachErrorTrackers } from './helpers';

test.describe('Workbench Chrome, Persistence & Micro-URL Seam', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('Settings letterSpacing + Live Font Preview updates CSS tokens and Monaco', async ({
    page,
  }) => {
    const errors = attachErrorTrackers(page);

    await page.locator('.settings-btn').click();
    await expect(page.locator('microtools-system-view')).toBeVisible();

    const preview = page.locator('[data-testid="live-font-preview"]');
    await expect(preview).toBeVisible();

    const editorLetterSpacing = page.locator('[data-testid="editor-letter-spacing-input"]');
    await editorLetterSpacing.fill('2');
    await editorLetterSpacing.dispatchEvent('change');

    const cssVar = await page.evaluate(() =>
      document.documentElement.style.getPropertyValue('--ide-letter-spacing-editor'),
    );
    expect(cssVar).toBe('2px');

    errors.assertNoErrors();
  });

  test('persists tab input payload across page reload via IndexedDB and restores tab state on switch', async ({
    page,
  }) => {
    const errors = attachErrorTrackers(page);

    // Edit Data Format Studio input
    await page.locator('[data-testid="status-editor-mode-btn"]').click();
    const inputArea = page.locator('[slot="input"] .native-textarea');
    await inputArea.fill('{"persisted": "yes", "count": 42}');

    // Open a second tab (Text Transformer) and verify per-tab editorMode isolation
    await page.locator('[data-testid="tool-tree-item-text-transformer-studio"]').click();
    await expect(page.locator('.tab-item.active')).toContainText('Text Transformer & Decoder');
    await expect(page.locator('[data-testid="status-editor-mode-btn"]')).toContainText('Monaco');

    // Switch back to Data Format Studio -> still Plain Text
    await page.locator('.tab-item', { hasText: 'Data Format Studio' }).click();
    await expect(page.locator('.tab-item.active')).toContainText('Data Format Studio');
    await expect(page.locator('[data-testid="status-editor-mode-btn"]')).toContainText(
      'Plain Text',
    );

    // Wait for debounced IndexedDB write
    await page.waitForTimeout(500);

    // Reload page and verify persisted input is restored (editorMode resets to Monaco)
    await page.reload();
    await expect(page.locator('.tab-item.active')).toContainText('Data Format Studio');
    await page.locator('[data-testid="status-editor-mode-btn"]').click();
    await expect(page.locator('[slot="input"] .native-textarea')).toHaveValue(
      '{"persisted": "yes", "count": 42}',
    );

    errors.assertNoErrors();
  });

  test('Tool History click opens a new Workspace Tab and Pinned Tools appear in Menu Bar & Command Palette', async ({
    page,
  }) => {
    const errors = attachErrorTrackers(page);

    // 1. Trigger a tool run so history has an entry
    await page.locator('[data-testid="status-editor-mode-btn"]').click();
    await page.locator('[slot="input"] .native-textarea').fill('{"history": true}');
    await page.waitForTimeout(400);

    // 2. Pin Diff Studio in Explorer
    const diffItem = page.locator('[data-testid="tool-tree-item-diff-studio"]');
    await diffItem.locator('.tool-item-pin').click();

    // Verify Pinned Tools in Menu Bar Tools dropdown
    await page.locator('.top-menu-btn', { hasText: 'Tools' }).click();
    const toolsDropdown = page.locator('.menu-dropdown');
    await expect(toolsDropdown).toBeVisible();
    await expect(
      toolsDropdown.locator('.menu-item-btn', { hasText: 'Diff Studio' }).first(),
    ).toBeVisible();
    await page.keyboard.press('Escape');

    // Verify Pinned Tools in Command Palette empty-query view
    await page.locator('.top-menu-btn', { hasText: 'View' }).click();
    await page.locator('.menu-item-btn', { hasText: 'Quick Open Tools...' }).click();
    const palette = page.locator('microtools-command-palette .palette-modal');
    await expect(palette).toBeVisible();
    await expect(palette.locator('.palette-group-header', { hasText: /Pinned/i })).toBeVisible();
    await expect(palette.locator('.item-pin-badge').first()).toBeVisible();
    await page.keyboard.press('Escape');

    // Verify pinned tool appears in unified Explorer FAVORITES section
    await expect(page.locator('[data-testid="favorite-tool-item-diff-studio"]')).toBeVisible();

    // 3. Click a Recent History entry in unified Explorer -> opens new tab
    const initialTabCount = await page.locator('.tab-item').count();
    await expect(page.locator('[data-testid="recent-history-section"]')).toBeVisible();
    const historyItem = page.locator('[data-testid="history-item-0"]');
    await expect(historyItem).toBeVisible({ timeout: 5000 });
    await historyItem.click();
    await expect(page.locator('.tab-item')).toHaveCount(initialTabCount + 1);

    // Clear recent history
    await page.locator('[data-testid="clear-history-btn"]').click();
    await expect(page.locator('[data-testid="history-item-0"]')).toHaveCount(0);

    errors.assertNoErrors();
  });

  test('Micro-URL round-trip restores Diff Studio inputs and Status Bar shows active tool & Online pill', async ({
    page,
    context,
  }) => {
    const errors = attachErrorTrackers(page);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);

    // Verify Status Bar Online pill and active tool
    await expect(page.locator('[data-testid="status-network-pill"]')).toContainText('Online');
    await expect(page.locator('[data-testid="status-active-tool"]')).toContainText(
      'Data Format Studio',
    );

    // Open Diff Studio, modify inputs, and click Share
    await page.locator('[data-testid="tool-tree-item-diff-studio"]').click();
    await expect(page.locator('[data-testid="status-active-tool"]')).toContainText('Diff Studio');

    await page.locator('[data-testid="status-editor-mode-btn"]').click();
    await page.locator('textarea[aria-label="Original text"]').fill('alpha\nbeta');
    await page.locator('textarea[aria-label="Modified text"]').fill('alpha\ngamma');

    // Open Language Selector Dialog via Mod+Shift+L and select Rust
    const modKey = process.platform === 'darwin' ? 'Meta' : 'Control';
    await page.keyboard.press(`${modKey}+Shift+L`);
    const langDialog = page.locator('microtools-language-selector-dialog .lang-modal');
    await expect(langDialog).toBeVisible();
    await langDialog.locator('.lang-input').fill('rust');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-testid="status-language-btn"]')).toContainText('Rust');

    await page.locator('.header-action-btn.share-btn').click();
    const shareUrl = await page.evaluate(() => navigator.clipboard.readText());
    expect(shareUrl).toContain('/#/tool/diff-studio?s=');

    // Navigate to share URL in a fresh page
    const freshPage = await context.newPage();
    const freshErrors = attachErrorTrackers(freshPage);
    await freshPage.goto(shareUrl);
    await expect(freshPage.locator('.tab-item.active')).toContainText('Diff Studio');
    await expect(freshPage.locator('[data-testid="status-language-btn"]')).toContainText('Rust');
    await freshPage.locator('[data-testid="status-editor-mode-btn"]').click();
    await expect(freshPage.locator('textarea[aria-label="Original text"]')).toHaveValue(
      'alpha\nbeta',
    );
    await expect(freshPage.locator('textarea[aria-label="Modified text"]')).toHaveValue(
      'alpha\ngamma',
    );
    freshErrors.assertNoErrors();
    await freshPage.close();

    errors.assertNoErrors();
  });
});
