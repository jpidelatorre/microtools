import { test, expect } from '@playwright/test';

test.describe('Tool Registry Seam', () => {
  test('discovers tools and allows switching the active tool', async ({ page }) => {
    await page.goto('/');

    // Verify application header branding
    await expect(page.locator('h1.brand-title')).toHaveText('Microtools');

    // Verify tool directory has discovered microtools
    const toolCards = page.locator('.tools-grid .tool-card');
    await expect(toolCards).toHaveCount(4);

    // Verify specific tool cards exist in directory
    await expect(page.locator('[data-testid="tool-text-data-studio"]')).toBeVisible();
    await expect(page.locator('[data-testid="tool-text-transformer-studio"]')).toBeVisible();
    await expect(page.locator('[data-testid="tool-diff-studio"]')).toBeVisible();

    // Select Text Transformer tool
    await page.locator('[data-testid="tool-text-transformer-studio"]').click();

    // Verify active tool workspace updates to selected tool
    await expect(page.locator('#active-tool-title')).toHaveText('Text Transformer & Decoder');
    await expect(page.locator('.tool-category-badge')).toHaveText('text');
  });
});
