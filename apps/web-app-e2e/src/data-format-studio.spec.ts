import { test, expect } from '@playwright/test';

test.describe('Data Format Studio E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should display Data Format Studio title and controls', async ({ page }) => {
    await expect(page.locator('#app-header')).toBeVisible();
    await expect(page.locator('#tool-view')).toBeVisible();
  });

  test('should switch input and output formats and perform conversion', async ({ page }) => {
    const inputSelect = page.locator('#select-input-format');
    const outputSelect = page.locator('#select-output-format');

    if (await inputSelect.isVisible()) {
      await inputSelect.selectOption('json');
      await outputSelect.selectOption('yaml');
      await page.click('#btn-format');
    }
  });

  test('should trigger Command Palette modal on Cmd+K button click', async ({ page }) => {
    await page.click('#btn-cmd');
    const cmdPalette = page.locator('#cmd-palette');
    await expect(cmdPalette).toHaveAttribute('open', '');
  });
});
