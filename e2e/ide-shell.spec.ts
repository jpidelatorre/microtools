import { test, expect } from '@playwright/test';

test.describe('IDE Shell Layout, Splitters & Theme Seam', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('renders simplified IDE panels with semantic structure and no Activity Bar', async ({
    page,
  }) => {
    await expect(page.locator('microtools-menu-bar')).toBeVisible();
    await expect(page.locator('microtools-activity-bar')).toHaveCount(0);
    await expect(page.locator('[data-testid="menubar-explorer-toggle"]')).toBeVisible();
    await expect(page.locator('microtools-tool-explorer')).toBeVisible();
    await expect(page.locator('.ide-workspace')).toBeVisible();
    await expect(page.locator('microtools-status-bar footer.status-bar')).toBeVisible();

    // Verify Desktop Menu Bar items (File, View, Help) and absence of Edit, Tools, Share, IDE Mode
    const menuButtons = page.locator('.top-menu-btn');
    await expect(menuButtons).toHaveCount(3);
    await expect(menuButtons.nth(0)).toHaveText('File');
    await expect(menuButtons.nth(1)).toHaveText('View');
    await expect(menuButtons.nth(2)).toHaveText('Help');
    await expect(page.locator('.share-btn')).toHaveCount(0);
    await expect(page.locator('.mode-badge')).toHaveCount(0);
    await expect(page.locator('microtools-menu-bar')).not.toContainText('IDE Mode');
  });

  test('toggles themes from Dark to Light and High Contrast via Settings', async ({ page }) => {
    const html = page.locator('html');

    // Open Settings via Menu Bar
    await page.locator('.settings-btn').click();
    await expect(page.locator('microtools-system-view')).toBeVisible();

    // Click Light Mode Card
    await page.locator('.theme-card', { hasText: 'Light Mode' }).click();
    await expect(html).toHaveAttribute('data-theme', 'vs-light');

    // Click High Contrast Card
    await page.locator('.theme-card', { hasText: 'High Contrast' }).click();
    await expect(html).toHaveAttribute('data-theme', 'hc-black');

    // Click Dark Mode Card
    await page.locator('.theme-card', { hasText: 'Dark Mode' }).click();
    await expect(html).toHaveAttribute('data-theme', 'vs-dark');
  });

  test('toggles Side Bar on Menu Bar Explorer button clicks and splitter double-click', async ({
    page,
  }) => {
    const sidebar = page.locator('.ide-sidebar');
    const explorerBtn = page.locator('[data-testid="menubar-explorer-toggle"]');

    // Initially visible
    await expect(sidebar).toBeVisible();

    // Clicking active Explorer button collapses Side Bar
    await explorerBtn.click();
    await expect(sidebar).toBeHidden();

    // Clicking Explorer button re-opens Side Bar
    await explorerBtn.click();
    await expect(sidebar).toBeVisible();

    // Double-clicking Side Bar splitter collapses Side Bar
    const sidebarSplitter = page.locator('.ide-sidebar-splitter [role="separator"]');
    await sidebarSplitter.dblclick();
    await expect(sidebar).toBeHidden();

    // Clicking Explorer button expands Side Bar
    await explorerBtn.click();
    await expect(sidebar).toBeVisible();
  });

  test('toggles Auxiliary Panel from Status Bar', async ({ page }) => {
    const auxPanel = page.locator('microtools-auxiliary-panel');

    // Initially collapsed
    await expect(auxPanel).toBeHidden();

    // Click Problems button in Status Bar to open Auxiliary Panel
    await page.locator('button[title*="Toggle Problems"]').click();
    await expect(auxPanel).toBeVisible();
    await expect(page.locator('.aux-tab-btn.active')).toHaveText(/Problems/);

    // Click Metrics button in Status Bar
    await page.locator('button[title*="Toggle Execution Metrics"]').click();
    await expect(auxPanel).toBeVisible();
    await expect(page.locator('.aux-tab-btn.active')).toHaveText(/Metrics/);

    // Close button in Auxiliary Panel
    await page.locator('.aux-action-btn.close-btn').click();
    await expect(auxPanel).toBeHidden();
  });

  test('renders unified Explorer sections and persists collapsed state across reload', async ({
    page,
  }) => {
    const favHeader = page.locator('#explorer-heading-favorites');
    const recentHeader = page.locator('#explorer-heading-recent');

    await expect(favHeader).toHaveAttribute('aria-expanded', 'true');
    await expect(recentHeader).toHaveAttribute('aria-expanded', 'true');

    await favHeader.click();
    await expect(favHeader).toHaveAttribute('aria-expanded', 'false');

    await page.reload();
    await expect(page.locator('#explorer-heading-favorites')).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await expect(page.locator('#explorer-heading-recent')).toHaveAttribute('aria-expanded', 'true');
  });
});
