import { test, expect } from '@playwright/test';

test.describe('System View Tabs & Shortcuts Rebinding Seam', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('opens About, Documentation, and Settings system view tabs', async ({ page }) => {
    // Open About via Help -> About Microtools IDE
    await page.locator('.top-menu-btn', { hasText: 'Help' }).click();
    await page.locator('.menu-item-btn', { hasText: 'About Microtools IDE' }).click();

    await expect(page.locator('.tab-item.active')).toContainText('About');
    await expect(page.locator('microtools-system-view')).toBeVisible();
    await expect(page.locator('.view-title')).toContainText('About Microtools');

    // Open Documentation via Help -> Documentation & Guides
    await page.locator('.top-menu-btn', { hasText: 'Help' }).click();
    await page.locator('.menu-item-btn', { hasText: 'Documentation & Guides' }).click();

    await expect(page.locator('.tab-item.active')).toContainText('Documentation');
    await expect(page.locator('.doc-card')).toHaveCount(3);

    // Open Settings via Activity Bar
    await page.locator('[data-testid="activitybar-settings"]').click();
    await expect(page.locator('.tab-item.active')).toContainText('Settings');
    await expect(page.locator('.theme-card')).toHaveCount(4);
  });

  test('opens Keyboard Shortcuts view and customizes hotkey with rebind modal', async ({ page }) => {
    // Open Keyboard Shortcuts via Help -> Keyboard Shortcuts Reference
    await page.locator('.top-menu-btn', { hasText: 'Help' }).click();
    await page.locator('.menu-item-btn', { hasText: 'Keyboard Shortcuts Reference' }).click();

    await expect(page.locator('.tab-item.active')).toContainText('Keyboard Shortcuts');

    // Filter shortcuts by search query
    const searchInput = page.locator('.shortcuts-search-input');
    await searchInput.fill('Quick Open');
    const rows = page.locator('.shortcuts-table tbody tr');
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('Quick Open Tools');

    // Click Edit to open Rebind Dialog
    await rows.first().locator('.edit-btn').click();
    const modal = page.locator('.rebind-dialog');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('Rebind: Quick Open Tools');

    // Cancel modal
    await modal.locator('.cancel-btn').click();
    await expect(modal).toBeHidden();
  });
});
