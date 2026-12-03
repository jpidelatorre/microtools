import { test, expect } from '@playwright/test';
import { attachErrorTrackers } from './helpers';

test.describe('Microtool Transformation Seam', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('verifies full-bleed zero-radius layout and absence of in-editor tool headers', async ({
    page,
  }) => {
    const errors = attachErrorTrackers(page);
    await page.locator('[data-testid="tool-tree-item-text-data-studio"]').click();
    await expect(page.locator('.tab-item.active')).toContainText('Data Format Studio');

    // In-editor meta header should be removed from DOM
    await expect(page.locator('.tool-meta-header')).toBeHidden();
    await expect(page.locator('.active-tool-name')).toBeHidden();

    // Active tool workspace should exist with full-bleed accessible region
    const workspace = page.locator('.active-tool-workspace');
    await expect(workspace).toBeVisible();
    await expect(workspace).toHaveAttribute('role', 'region');
    await expect(workspace).toHaveAttribute('aria-label', /Data Format Studio/);

    // Options toolbar renders at top
    const optionsBar = page.locator('.shell-options-bar');
    await expect(optionsBar).toBeVisible();
    errors.assertNoErrors();
  });

  test('converts JSON to YAML client-side in Data Format Studio and displays auto-detect badge', async ({
    page,
  }) => {
    const errors = attachErrorTrackers(page);
    await page.locator('[data-testid="tool-tree-item-text-data-studio"]').click();
    await expect(page.locator('.tab-item.active')).toContainText('Data Format Studio');

    // Switch tab to plain text mode via Status Bar for straightforward reliable DOM interaction
    await page.locator('[data-testid="status-editor-mode-btn"]').click();

    // Type JSON payload in input textarea
    const inputArea = page.locator('[slot="input"] .native-textarea');
    await inputArea.fill('{"name":"Microtools","privacy":"offline-first"}');

    // Verify auto-detected format in Status Bar
    const inputLangBtn = page.locator('[data-testid="status-input-language-btn"]');
    await expect(inputLangBtn).toBeVisible();
    await expect(inputLangBtn).toContainText('⚡ JSON');

    // Select YAML output format via Status Bar Language Selector Dialog
    await page.locator('[data-testid="status-output-language-btn"]').click();
    const langDialog = page.locator('microtools-language-selector-dialog .lang-modal');
    await expect(langDialog).toBeVisible();
    await langDialog.locator('.lang-item', { hasText: 'YAML' }).click();

    // Verify output pane shows converted YAML
    const outputArea = page.locator('[slot="output"] .native-textarea');
    await expect(outputArea).toHaveValue(/name: Microtools\s+privacy: offline-first/);
    errors.assertNoErrors();
  });

  test('transforms case and encodes Base64 client-side in Text Transformer', async ({ page }) => {
    const errors = attachErrorTrackers(page);
    await page.locator('[data-testid="tool-tree-item-text-transformer-studio"]').click();
    await expect(page.locator('.tab-item.active')).toContainText('Text Transformer & Decoder');

    // Switch tab to plain text mode via Status Bar
    await page.locator('[data-testid="status-editor-mode-btn"]').click();

    const inputArea = page.locator('[slot="input"] .native-textarea');
    const outputArea = page.locator('[slot="output"] .native-textarea');

    // 1. Case conversion (default camelCase)
    await inputArea.fill('hello world test');
    await expect(outputArea).toHaveValue('helloWorldTest');

    // 2. Base64 encoding
    await page.locator('select[aria-label="Transform Category"]').selectOption('codec');
    await page.locator('select[aria-label="Codec Format"]').selectOption('base64');
    await page.locator('select[aria-label="Codec Direction"]').selectOption('encode');

    await inputArea.fill('Hello Microtools!');
    await expect(outputArea).toHaveValue('SGVsbG8gTWljcm90b29scyE=');
    errors.assertNoErrors();
  });

  test('computes diff in Diff Studio and supports input swapping', async ({ page }) => {
    const errors = attachErrorTrackers(page);
    await page.locator('[data-testid="tool-tree-item-diff-studio"]').click();
    await expect(page.locator('.tab-item.active')).toContainText('Diff Studio');

    // Switch to native textareas for deterministic text assertion
    await page.locator('[data-testid="status-editor-mode-btn"]').click();

    const origTextarea = page.locator('textarea[aria-label="Original text"]');
    const modTextarea = page.locator('textarea[aria-label="Modified text"]');

    await origTextarea.fill('line 1\nline 2 original');
    await modTextarea.fill('line 1\nline 2 modified');

    // Verify diff statistics bar reflects changes
    const statsBar = page.locator('.diff-stats-bar');
    await expect(statsBar).toBeVisible();
    await expect(statsBar.locator('.stat-badge.added')).toContainText('+1 Added');
    await expect(statsBar.locator('.stat-badge.removed')).toContainText('-1 Removed');

    // Test Swap button
    const swapBtn = page.locator('[data-testid="swap-diff"]');
    await expect(swapBtn).toBeVisible();
    await swapBtn.click();

    await expect(origTextarea).toHaveValue('line 1\nline 2 modified');
    await expect(modTextarea).toHaveValue('line 1\nline 2 original');
    errors.assertNoErrors();
  });
});
