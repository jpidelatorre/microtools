import { test, expect } from '@playwright/test';

test.describe('Microtool Transformation Seam', () => {
  test('converts JSON to YAML client-side in Data Format Studio', async ({ page }) => {
    await page.goto('/');

    // Select Data Format Studio if not already active
    await page.locator('[data-testid="tool-text-data-studio"]').click();
    await expect(page.locator('#active-tool-title')).toHaveText('Data Format Studio');

    // Switch input & output to plain text mode for straightforward reliable DOM interaction
    await page.locator('[slot="input"] .fallback-toggle-btn').click();
    await page.locator('[slot="output"] .fallback-toggle-btn').click();

    // Type JSON payload in input textarea
    const inputArea = page.locator('[slot="input"] .native-textarea');
    await inputArea.fill('{"name":"Microtools","privacy":"offline-first"}');

    // Select Convert Format and YAML output
    await page.locator('select[aria-label="Data Operation"]').selectOption('convert');
    await page.locator('select[aria-label="Output Format"]').selectOption('yaml');

    // Verify output pane shows converted YAML
    const outputArea = page.locator('[slot="output"] .native-textarea');
    await expect(outputArea).toHaveValue(/name: Microtools\s+privacy: offline-first/);
  });

  test('transforms case and encodes Base64 client-side in Text Transformer', async ({ page }) => {
    await page.goto('/');

    // Select Text Transformer & Decoder tool
    await page.locator('[data-testid="tool-text-transformer-studio"]').click();
    await expect(page.locator('#active-tool-title')).toHaveText('Text Transformer & Decoder');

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
});
