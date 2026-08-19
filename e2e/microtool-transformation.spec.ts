import { test, expect } from '@playwright/test';

test.describe('Microtool Transformation Seam', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('verifies full-bleed zero-radius layout and absence of in-editor tool headers', async ({ page }) => {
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
  });

  test('converts JSON to YAML client-side in Data Format Studio and displays auto-detect badge', async ({ page }) => {
    // Select Data Format Studio if not already active
    await page.locator('[data-testid="tool-tree-item-text-data-studio"]').click();
    await expect(page.locator('.tab-item.active')).toContainText('Data Format Studio');

    // Switch input & output to plain text mode for straightforward reliable DOM interaction
    await page.locator('[slot="input"] .fallback-toggle-btn').click();
    await page.locator('[slot="output"] .fallback-toggle-btn').click();

    // Type JSON payload in input textarea
    const inputArea = page.locator('[slot="input"] .native-textarea');
    await inputArea.fill('{"name":"Microtools","privacy":"offline-first"}');

    // Verify auto-detected format badge
    const detectedBadge = page.locator('.detected-badge');
    await expect(detectedBadge).toBeVisible();
    await expect(detectedBadge).toContainText('JSON');

    // Select Convert Format and YAML output
    await page.locator('select[aria-label="Data Operation"]').selectOption('convert');
    await page.locator('select[aria-label="Output Format"]').selectOption('yaml');

    // Verify output pane shows converted YAML
    const outputArea = page.locator('[slot="output"] .native-textarea');
    await expect(outputArea).toHaveValue(/name: Microtools\s+privacy: offline-first/);
  });

  test('transforms case and encodes Base64 client-side in Text Transformer', async ({ page }) => {
    // Select Text Transformer & Decoder tool
    await page.locator('[data-testid="tool-tree-item-text-transformer-studio"]').click();
    await expect(page.locator('.tab-item.active')).toContainText('Text Transformer & Decoder');

    // Switch input & output to plain text mode
    await page.locator('[slot="input"] .fallback-toggle-btn').click();
    await page.locator('[slot="output"] .fallback-toggle-btn').click();

    // Input text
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
  });

  test('computes side-by-side diff in Diff Studio and supports input swapping', async ({ page }) => {
    // Select Diff Studio
    await page.locator('[data-testid="tool-tree-item-diff-studio"]').click();
    await expect(page.locator('.tab-item.active')).toContainText('Diff Studio');

    // Switch left, right, and diff to native textareas
    const originalCol = page.locator('.diff-input-col').nth(0);
    const modifiedCol = page.locator('.diff-input-col').nth(1);

    await originalCol.locator('.fallback-toggle-btn').click();
    await modifiedCol.locator('.fallback-toggle-btn').click();

    // Fill original and modified text
    const origTextarea = originalCol.locator('.native-textarea');
    const modTextarea = modifiedCol.locator('.native-textarea');

    await origTextarea.fill('line 1\nline 2 original');
    await modTextarea.fill('line 1\nline 2 modified');

    // Verify diff statistics bar reflects changes
    const statsBar = page.locator('.diff-stats-bar');
    await expect(statsBar).toBeVisible();
    await expect(statsBar.locator('.stat-badge.added')).toContainText('+1 Added');
    await expect(statsBar.locator('.stat-badge.removed')).toContainText('-1 Removed');

    // Test Swap button
    const swapBtn = page.locator('.swap-btn');
    await expect(swapBtn).toBeVisible();
    await swapBtn.click();

    await expect(origTextarea).toHaveValue('line 1\nline 2 modified');
    await expect(modTextarea).toHaveValue('line 1\nline 2 original');
  });
});
