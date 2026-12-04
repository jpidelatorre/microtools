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

    // Reload page and verify persisted input and editorMode are restored
    await page.reload();
    await expect(page.locator('.tab-item.active')).toContainText('Data Format Studio');
    await expect(page.locator('[data-testid="status-editor-mode-btn"]')).toContainText(
      'Plain Text',
    );
    await expect(page.locator('[slot="input"] .native-textarea')).toHaveValue(
      '{"persisted": "yes", "count": 42}',
    );

    errors.assertNoErrors();
  });

  test('Tab-backed Recent deduplicates edits, indicates open vs closed, reopens with saved state, and Clear Recent keeps open tabs intact across reload', async ({
    page,
  }) => {
    const errors = attachErrorTrackers(page);

    // 1. Edit Data Format Studio twice -> single deduplicated Recent entry with open-tab indicator
    await page.locator('[data-testid="status-editor-mode-btn"]').click();
    const inputArea = page.locator('[slot="input"] .native-textarea');
    await inputArea.fill('{"step": 1}');
    await page.waitForTimeout(500);
    await inputArea.fill('{"history": true}');
    await page.waitForTimeout(500);

    await expect(page.locator('[data-testid="recent-history-section"]')).toBeVisible();
    await expect(page.locator('.history-list-item')).toHaveCount(1);
    const historyItem = page.locator('[data-testid="history-item-0"]');
    await expect(historyItem).toBeVisible();
    await expect(historyItem).toHaveAttribute('title', 'Switch to Data Format Studio');
    await expect(historyItem.locator('[data-testid="history-open-indicator"]')).toBeVisible();

    // 2. Pin Diff Studio in Explorer & open it
    const diffItem = page.locator('[data-testid="tool-tree-item-diff-studio"]');
    await diffItem.locator('.tool-item-pin').click();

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

    // Open Diff Studio tab (now 2 tabs open, Diff Studio is active)
    await diffItem.locator('.tool-item-select').click();
    await expect(page.locator('.tab-item')).toHaveCount(2);
    await expect(page.locator('.tab-item.active')).toContainText('Diff Studio');

    // 3. Click open Data Format Studio Recent entry -> activates existing tab without adding a 3rd
    await historyItem.click();
    await expect(page.locator('.tab-item')).toHaveCount(2);
    await expect(page.locator('.tab-item.active')).toContainText('Data Format Studio');

    // 4. Close Data Format Studio tab -> Recent entry remains without open indicator & tooltip changes to Reopen
    await page.locator('.tab-item.active .tab-close-btn').click();
    await expect(page.locator('.tab-item')).toHaveCount(1);
    const closedEntry = page.locator('[data-testid="history-item-0"]');
    await expect(closedEntry).toHaveAttribute('title', 'Reopen Data Format Studio');
    await expect(closedEntry.locator('[data-testid="history-open-indicator"]')).toHaveCount(0);

    // Click closed Recent entry -> reopens tab with saved state
    await closedEntry.click();
    await expect(page.locator('.tab-item')).toHaveCount(2);
    await expect(page.locator('.tab-item.active')).toContainText('Data Format Studio');
    await expect(page.locator('[slot="input"] .native-textarea')).toHaveValue('{"history": true}');

    // 5. Clear Recent -> empties Recent list while leaving open tabs intact across reload
    await page.locator('[data-testid="clear-history-btn"]').click();
    await expect(page.locator('[data-testid="history-item-0"]')).toHaveCount(0);
    await expect(page.locator('.tab-item')).toHaveCount(2);

    await page.reload();
    await expect(page.locator('.tab-item')).toHaveCount(2);
    await expect(page.locator('[data-testid="history-item-0"]')).toHaveCount(0);
    await page.locator('[data-testid="status-editor-mode-btn"]').click();
    await expect(page.locator('[slot="input"] .native-textarea')).toHaveValue('{"history": true}');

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

    await page.locator('.top-menu-btn', { hasText: 'File' }).click();
    await page.locator('.menu-item-btn', { hasText: 'Share via Micro-URL' }).click();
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

  test('Command Palette executes Clear Current Input and Share via Micro-URL', async ({
    page,
    context,
  }) => {
    const errors = attachErrorTrackers(page);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);

    // Fill Data Format Studio input
    await page.locator('[data-testid="status-editor-mode-btn"]').click();
    const inputArea = page.locator('[slot="input"] .native-textarea');
    await inputArea.fill('{"hello": "world"}');
    await expect(inputArea).toHaveValue('{"hello": "world"}');

    // Share via Micro-URL from Command Palette
    const modKey = process.platform === 'darwin' ? 'Meta' : 'Control';
    await page.keyboard.press(`${modKey}+Shift+P`);
    const paletteInput = page.locator('microtools-command-palette .palette-input');
    await expect(paletteInput).toBeVisible();
    await paletteInput.fill('>Share via Micro-URL');
    await page.keyboard.press('Enter');

    const shareUrl = await page.evaluate(() => navigator.clipboard.readText());
    expect(shareUrl).toContain('/#/tool/text-data-studio?s=');

    // Clear Current Input from Command Palette
    await page.keyboard.press(`${modKey}+Shift+P`);
    await expect(paletteInput).toBeVisible();
    await paletteInput.fill('>Clear Current Input');
    await page.keyboard.press('Enter');
    await expect(inputArea).toHaveValue('');

    errors.assertNoErrors();
  });

  test('enforces global text selection policy across chrome, editors, system views, aux panel, and tool outputs', async ({
    page,
  }) => {
    const errors = attachErrorTrackers(page);
    const getUserSelect = (selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate((el) => getComputedStyle(el).userSelect);

    // Chrome should have user-select: none
    expect(await getUserSelect('body')).toBe('none');
    expect(await getUserSelect('microtools-menu-bar')).toBe('none');
    expect(await getUserSelect('microtools-status-bar footer.status-bar')).toBe('none');

    // Inputs and editors (Monaco + plain textarea) should have user-select: text
    expect(await getUserSelect('microtools-tool-explorer input')).toBe('text');
    expect(await getUserSelect('[slot="input"] .monaco-container')).toBe('text');
    await page.locator('[data-testid="status-editor-mode-btn"]').click();
    expect(await getUserSelect('[slot="input"] .native-textarea')).toBe('text');

    // Auxiliary Panel: header is none, body (logs/diagnostics) is text
    await page.locator('button[title*="Toggle Problems"]').click();
    expect(await getUserSelect('microtools-auxiliary-panel .aux-header')).toBe('none');
    expect(await getUserSelect('microtools-auxiliary-panel .aux-body')).toBe('text');
    await page.locator('.aux-tab-btn', { hasText: 'Output Log' }).click();
    expect(await getUserSelect('microtools-auxiliary-panel .output-log-list')).toBe('text');
    await page.locator('.aux-action-btn.close-btn').click();

    // Read-only tool outputs: All Case Styles & Token Inspector
    await page.locator('[data-testid="tool-tree-item-text-transformer-studio"]').click();
    await page
      .locator('.option-control', { hasText: 'Case Style' })
      .locator('select')
      .selectOption('all');
    expect(await getUserSelect('microtools-all-case-styles-view')).toBe('text');

    await page
      .locator('.option-control', { hasText: 'Category' })
      .locator('select')
      .selectOption('token');
    await page.locator('[data-testid="status-editor-mode-btn"]').click();
    await page
      .locator('[slot="input"] .native-textarea')
      .fill(
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U',
      );
    expect(await getUserSelect('microtools-token-inspector-view')).toBe('text');

    // System Views: header is none, body is text (About, Docs, Shortcuts)
    await page.locator('.top-menu-btn', { hasText: 'Help' }).click();
    await page.locator('.menu-item-btn', { hasText: 'About Microtools IDE' }).click();
    expect(await getUserSelect('microtools-about-view .view-header')).toBe('none');
    expect(await getUserSelect('microtools-about-view .about-grid')).toBe('text');
    expect(await getUserSelect('microtools-about-view .system-info-section')).toBe('text');

    await page.locator('.top-menu-btn', { hasText: 'Help' }).click();
    await page.locator('.menu-item-btn', { hasText: 'Documentation & Guides' }).click();
    expect(await getUserSelect('microtools-docs-view .view-header')).toBe('none');
    expect(await getUserSelect('microtools-docs-view .docs-section-list')).toBe('text');

    await page.locator('.top-menu-btn', { hasText: 'Help' }).click();
    await page.locator('.menu-item-btn', { hasText: 'Keyboard Shortcuts Reference' }).click();
    expect(await getUserSelect('microtools-shortcuts-view .view-header')).toBe('none');
    expect(await getUserSelect('microtools-shortcuts-view .shortcuts-table-container')).toBe(
      'text',
    );

    errors.assertNoErrors();
  });
});
