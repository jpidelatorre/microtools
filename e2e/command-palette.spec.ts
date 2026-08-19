import { test, expect } from '@playwright/test';

test.describe('Command Palette & Quick Open Seam', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('opens Quick Open modal and filters tools', async ({ page }) => {
    const palette = page.locator('microtools-command-palette .palette-modal');
    const input = page.locator('.palette-input');

    // Open via View -> Quick Open Tools...
    await page.locator('.top-menu-btn', { hasText: 'View' }).click();
    await page.locator('.menu-item-btn', { hasText: 'Quick Open Tools...' }).click();
    await expect(palette).toBeVisible();

    // Type query to filter tools
    await input.fill('diff');
    const results = page.locator('.palette-item');
    await expect(results).toHaveCount(1);
    await expect(results.first()).toContainText('Diff Studio');

    // Click on Diff Studio item
    await results.first().click();
    await expect(palette).toBeHidden();

    // Verify Diff Studio tab is now active in workspace
    await expect(page.locator('.tab-item.active')).toContainText('Diff Studio');
  });

  test('opens Command Palette via Menu Bar and executes command', async ({ page }) => {
    const palette = page.locator('microtools-command-palette .palette-modal');
    const input = page.locator('.palette-input');

    // Open via View -> Command Palette...
    await page.locator('.top-menu-btn', { hasText: 'View' }).click();
    await page.locator('.menu-item-btn', { hasText: 'Command Palette...' }).click();

    await expect(palette).toBeVisible();
    await expect(input).toHaveValue('>');

    // Search for Settings command
    await input.fill('>settings');
    const results = page.locator('.palette-item');
    await expect(results.first()).toContainText('Open Settings');

    // Click Open Settings item
    await results.first().click();
    await expect(palette).toBeHidden();

    // Verify Settings view is open
    await expect(page.locator('.tab-item.active')).toContainText('Settings');
    await expect(page.locator('microtools-system-view')).toBeVisible();
  });

  test('dismisses palette on Escape key', async ({ page }) => {
    const palette = page.locator('microtools-command-palette .palette-modal');

    // Open via View menu
    await page.locator('.top-menu-btn', { hasText: 'View' }).click();
    await page.locator('.menu-item-btn', { hasText: 'Quick Open Tools...' }).click();
    await expect(palette).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(palette).toBeHidden();
  });
});
