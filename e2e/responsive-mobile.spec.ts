import { test, expect } from '@playwright/test';

test.describe('3-Tier Responsive Mobile & Tablet Seam', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('adapts to mobile viewport (<768px) with Menu Bar toggles and mutual-exclusion drawers', async ({
    page,
  }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });

    const container = page.locator('.ide-container');
    await expect(container).toHaveClass(/tier-mobile|mobile-layout/);
    await expect(page.locator('microtools-activity-bar')).toHaveCount(0);

    const sidebar = page.locator('.ide-sidebar');
    const closeDrawerBtn = page.locator(
      '.sidebar-header .header-btn[aria-label="Collapse Side Bar"]',
    );
    const explorerToggle = page.locator('[data-testid="menubar-explorer-toggle"]');
    const hamburgerBtn = page.locator('.mobile-hamburger-btn');

    // If sidebar drawer is currently open, close it with the header close button
    if (await sidebar.isVisible()) {
      await closeDrawerBtn.click();
      await expect(sidebar).toBeHidden();
    }

    // Open Explorer via Menu Bar toggle, then open mobile menu drawer -> closes sidebar
    await explorerToggle.click();
    await expect(sidebar).toBeVisible();

    await hamburgerBtn.click();
    await expect(page.locator('.mobile-drawer-sheet')).toBeVisible();
    await expect(sidebar).toBeHidden();

    // Trigger Toggle Primary Side Bar from inside mobile drawer -> closes drawer and opens sidebar
    await page.locator('.drawer-item-btn', { hasText: 'Toggle Primary Side Bar' }).click();
    await expect(page.locator('.mobile-drawer-sheet')).toHaveCount(0);
    await expect(sidebar).toBeVisible();

    // Close sidebar via header close button
    await closeDrawerBtn.click();
    await expect(sidebar).toBeHidden();
  });

  test('adapts to tablet viewport (768px - 1023px) with left=0 push overlay drawer', async ({
    page,
  }) => {
    // Set tablet viewport
    await page.setViewportSize({ width: 850, height: 1024 });

    const container = page.locator('.ide-container');
    await expect(container).toHaveClass(/tier-tablet/);
    await expect(page.locator('microtools-activity-bar')).toHaveCount(0);

    // Side Bar opens as floating push overlay
    const sidebar = page.locator('.ide-sidebar');
    await expect(sidebar).toBeVisible();

    // Backdrop is present for overlay dismiss
    const backdrop = page.locator('.ide-sidebar-backdrop');
    await expect(backdrop).toBeVisible();

    await backdrop.click();
    await expect(sidebar).toBeHidden();
  });

  test('switches tabs and toggles between single and stacked mode on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });

    const sidebar = page.locator('.ide-sidebar');
    const closeDrawerBtn = page.locator(
      '.sidebar-header .header-btn[aria-label="Collapse Side Bar"]',
    );
    if (await sidebar.isVisible()) {
      await closeDrawerBtn.click();
      await expect(sidebar).toBeHidden();
    }

    // Verify active tool tab is present
    await expect(page.locator('.tab-item.active')).toContainText('Data Format Studio');

    // Verify mobile controls bar
    const controlsBar = page.locator('.mobile-controls-bar');
    await expect(controlsBar).toBeVisible();

    // Verify tabs
    const inputTab = controlsBar.locator('.tab-btn[data-tab="input"]');
    const optionsTab = controlsBar.locator('.tab-btn[data-tab="options"]');
    const outputTab = controlsBar.locator('.tab-btn[data-tab="output"]');

    await expect(inputTab).toBeVisible();
    await expect(optionsTab).toBeVisible();
    await expect(outputTab).toBeVisible();

    // Switch to Output Tab
    await outputTab.click();
    await expect(outputTab).toHaveClass(/active/);
    await expect(page.locator('.pane-output')).toHaveClass(/active/);

    // Toggle Stacked mode
    const modeBtn = controlsBar.locator('.mode-switch-btn');
    await expect(modeBtn).toContainText('⬍ Stacked');

    await modeBtn.click();
    await expect(page.locator('.layout-stacked')).toBeVisible();
    await expect(modeBtn).toContainText('⧉ Single');

    // Both input and output panes are visible in stacked mode
    await expect(page.locator('.pane-input')).toBeVisible();
    await expect(page.locator('.pane-output')).toBeVisible();
  });
});
