import { test, expect } from '@playwright/test';

test.describe('Workspace Tab Strip & Multi-Session Seam', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('manages multiple tool tabs with preserved state and pinning protection', async ({
    page,
  }) => {
    // 1. Initial default tab: Data Format Studio
    await expect(page.locator('.tab-item.active')).toContainText('Data Format Studio');

    // 2. Open Text Transformer from Side Bar
    await page.locator('[data-testid="tool-tree-item-text-transformer-studio"]').click();

    // Verify two tabs exist and second is active
    const tabs = page.locator('.tab-item');
    await expect(tabs).toHaveCount(2);
    await expect(tabs.nth(1)).toHaveClass(/active/);
    await expect(tabs.nth(1)).toContainText('Text Transformer & Decoder');

    // 3. Switch back to first tab
    await tabs.nth(0).click();
    await expect(tabs.nth(0)).toHaveClass(/active/);
    await expect(tabs.nth(0)).toContainText('Data Format Studio');

    // Switch back to second tab
    await tabs.nth(1).click();
    await expect(tabs.nth(1)).toHaveClass(/active/);
    await expect(tabs.nth(1)).toContainText('Text Transformer & Decoder');

    // 4. Pin first tab (right click -> Pin Tab)
    await tabs.nth(0).click({ button: 'right' });
    const pinOption = page.locator('.context-menu-item', { hasText: 'Pin Tab' });
    await expect(pinOption).toBeVisible();
    await pinOption.click();
    await expect(page.locator('.tab-item.pinned')).toBeVisible();

    // 5. Close non-pinned second tab
    await tabs.nth(1).locator('.tab-close-btn').click();
    await expect(page.locator('.tab-item')).toHaveCount(1);
    await expect(page.locator('.tab-item').first()).toHaveClass(/pinned/);

    // 6. Close All Tabs protects the pinned tab (tab remains open)
    await page.locator('.top-menu-btn', { hasText: 'File' }).click();
    await page.locator('.menu-item-btn', { hasText: 'Close All Tabs' }).click();
    await expect(page.locator('.tab-item.pinned')).toHaveCount(1);

    // 7. Unpin tab and close it to show welcome screen
    await page.locator('.tab-item.pinned').click({ button: 'right' });
    const unpinOption = page.locator('.context-menu-item', { hasText: 'Unpin Tab' });
    await expect(unpinOption).toBeVisible();
    await unpinOption.click();

    await page.locator('.tab-item .tab-close-btn').click();

    // Verify WorkspaceWelcome card is displayed
    await expect(page.locator('microtools-workspace-welcome')).toBeVisible();
    await expect(page.locator('.welcome-title')).toHaveText('Microtools IDE');

    // Launch tool from Quick Launch card
    await page.locator('.tool-card', { hasText: 'Diff Studio' }).click();
    await expect(page.locator('.tab-item.active')).toContainText('Diff Studio');
  });

  test('renders tabs overflow dropdown unclipped and selectable when tabs overflow', async ({
    page,
  }) => {
    // Duplicate active tab multiple times so tabs overflow the strip width
    for (let i = 0; i < 8; i++) {
      await page.locator('.tab-item.active').click({ button: 'right' });
      await page.locator('.context-menu-item', { hasText: 'Duplicate Tab' }).click();
    }

    await expect(page.locator('.tab-item')).toHaveCount(9);

    // Open overflow dropdown
    await page.locator('.overflow-btn').click();
    const dropdown = page.locator('.overflow-dropdown');
    await expect(dropdown).toBeVisible();

    // Verify dropdown is not clipped by .tab-strip-container (elementFromPoint hits the item)
    const stripBox = await page.locator('.tab-strip-container').boundingBox();
    const dropdownBox = await dropdown.boundingBox();
    expect(stripBox).not.toBeNull();
    expect(dropdownBox).not.toBeNull();
    expect(dropdownBox!.height).toBeGreaterThan(50);
    expect(dropdownBox!.y + dropdownBox!.height).toBeGreaterThan(stripBox!.y + stripBox!.height);

    const firstOverflowItem = dropdown.locator('.overflow-item').first();
    await expect(firstOverflowItem).toBeVisible();
    const itemBox = await firstOverflowItem.boundingBox();
    expect(itemBox).not.toBeNull();
    const hitInDropdown = await page.evaluate(
      ({ x, y }) => {
        const el = document.elementFromPoint(x, y);
        return Boolean(el?.closest('.overflow-dropdown'));
      },
      { x: itemBox!.x + itemBox!.width / 2, y: itemBox!.y + itemBox!.height / 2 },
    );
    expect(hitInDropdown).toBe(true);

    // Select the first item in the overflow dropdown and verify it activates and closes dropdown
    await firstOverflowItem.click();
    await expect(dropdown).toBeHidden();
    await expect(page.locator('.tab-item').first()).toHaveClass(/active/);
  });
});
