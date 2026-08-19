import { test, expect } from '@playwright/test';

test.describe('3-Tier Responsive Mobile & Tablet Seam', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('adapts to mobile viewport (<768px) with bottom rail and slide-over drawer', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });

    const container = page.locator('.ide-container');
    await expect(container).toHaveClass(/tier-mobile|mobile-layout/);

    // Verify activity bar is positioned at the bottom
    await expect(page.locator('microtools-activity-bar')).toBeVisible();

    const sidebar = page.locator('.ide-sidebar');
    const closeDrawerBtn = page.locator('.sidebar-header .header-btn[aria-label="Collapse Side Bar"]');

    // If sidebar drawer is currently open, close it with the header close button
    if (await sidebar.isVisible()) {
      await closeDrawerBtn.click();
      await expect(sidebar).toBeHidden();
    }

    // Click Explorer in Activity Bar to open mobile slide-over drawer
    await page.locator('[data-testid="activitybar-tools"]').click();
    await expect(sidebar).toBeVisible();

    // Close drawer via header close button
    await closeDrawerBtn.click();
    await expect(sidebar).toBeHidden();
  });

  test('adapts to tablet viewport (768px - 1023px) with left activity bar and push overlay drawer', async ({ page }) => {
    // Set tablet viewport
    await page.setViewportSize({ width: 850, height: 1024 });

    const container = page.locator('.ide-container');
    await expect(container).toHaveClass(/tier-tablet/);

    // Activity bar is on the left
    await expect(page.locator('microtools-activity-bar')).toBeVisible();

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
    const closeDrawerBtn = page.locator('.sidebar-header .header-btn[aria-label="Collapse Side Bar"]');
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
