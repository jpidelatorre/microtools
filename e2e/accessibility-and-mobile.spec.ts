import { test, expect, Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { attachErrorTrackers } from './helpers';

async function assertWcagAndNoOverflow(page: Page, contextLabel: string): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .exclude('.monaco-editor .view-lines')
    .analyze();

  const seriousOrCritical = results.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious',
  );
  expect(
    seriousOrCritical,
    `[${contextLabel}] WCAG 2.1 AA critical/serious violations: ${JSON.stringify(
      seriousOrCritical.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
      null,
      2,
    )}`,
  ).toEqual([]);

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    overflow.scrollWidth,
    `[${contextLabel}] Horizontal overflow detected: scrollWidth=${overflow.scrollWidth} > clientWidth=${overflow.clientWidth}`,
  ).toBeLessThanOrEqual(overflow.clientWidth);
}

async function assertMinTouchTargets(page: Page, selector: string, minPx = 40): Promise<void> {
  const boxes = await page.locator(selector).evaluateAll((els) =>
    els
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      })
      .map((el) => {
        const rect = el.getBoundingClientRect();
        return {
          text: (el.textContent ?? '').trim().slice(0, 30),
          width: rect.width,
          height: rect.height,
        };
      }),
  );

  expect(boxes.length).toBeGreaterThan(0);
  for (const box of boxes) {
    expect(
      box.height >= minPx || box.width >= minPx,
      `Control "${box.text}" (${box.width.toFixed(1)}x${box.height.toFixed(1)}) is smaller than ${minPx}px`,
    ).toBe(true);
    expect(
      box.height,
      `Control "${box.text}" height ${box.height.toFixed(1)}px is below ${minPx}px`,
    ).toBeGreaterThanOrEqual(minPx);
  }
}

async function closeMobileSidebarIfOpen(page: Page): Promise<void> {
  const sidebar = page.locator('.ide-sidebar');
  const closeDrawerBtn = page.locator(
    '.sidebar-header .header-btn[aria-label="Collapse Side Bar"]',
  );
  if (await sidebar.isVisible()) {
    await closeDrawerBtn.click();
    await expect(sidebar).toBeHidden();
  }
}

test.describe('WCAG 2.1 AA Accessibility, Overflow & Mobile Touch Gates', () => {
  test('Desktop (1280x800): passes @axe-core/playwright and zero overflow across all studios, Settings & Command Palette', async ({
    page,
  }) => {
    const errors = attachErrorTrackers(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // 1. Data Format Studio
    await expect(page.locator('.tab-item.active')).toContainText('Data Format Studio');
    await assertWcagAndNoOverflow(page, 'Desktop Data Format Studio');

    // 2. Diff Studio
    await page.locator('[data-testid="tool-tree-item-diff-studio"]').click();
    await expect(page.locator('.tab-item.active')).toContainText('Diff Studio');
    await expect(page.locator('.monaco-diff-editor')).toBeVisible({ timeout: 15000 });
    await assertWcagAndNoOverflow(page, 'Desktop Diff Studio');

    // 3. Text Transformer Studio (including All Case Styles)
    await page.locator('[data-testid="tool-tree-item-text-transformer-studio"]').click();
    await expect(page.locator('.tab-item.active')).toContainText('Text Transformer & Decoder');
    await page.locator('select[aria-label="Case Style"]').selectOption('all');
    await expect(page.locator('microtools-all-case-styles-view')).toBeVisible();
    await assertWcagAndNoOverflow(page, 'Desktop Text Transformer Studio');

    // 4. Settings System View
    await page.locator('.settings-btn').click();
    await expect(page.locator('microtools-system-view')).toBeVisible();
    await assertWcagAndNoOverflow(page, 'Desktop Settings');

    // 5. Command Palette
    await page.locator('.top-menu-btn', { hasText: 'View' }).click();
    await page.locator('.menu-item-btn', { hasText: 'Quick Open Tools...' }).click();
    await expect(page.locator('microtools-command-palette .palette-modal')).toBeVisible();
    await assertWcagAndNoOverflow(page, 'Desktop Command Palette');
    await page.keyboard.press('Escape');

    errors.assertNoErrors();
  });

  test('Mobile (375x667): passes @axe-core/playwright, zero overflow & >= 40px touch targets across Single Pane, Stacked, fallback & studios', async ({
    page,
  }) => {
    const errors = attachErrorTrackers(page);
    await page.goto('/');
    await page.setViewportSize({ width: 375, height: 667 });
    await expect(page.locator('.ide-container')).toHaveClass(/tier-mobile/);

    await closeMobileSidebarIfOpen(page);

    // 1. Data Format Studio — Single Pane + >= 40px touch targets
    await expect(page.locator('.tab-item.active')).toContainText('Data Format Studio');
    await assertMinTouchTargets(
      page,
      '.mobile-controls-bar .tab-btn, .mobile-controls-bar .mode-switch-btn',
    );
    await assertMinTouchTargets(page, 'microtools-status-bar .status-btn');
    await assertWcagAndNoOverflow(page, 'Mobile Data Format Single Pane');

    // Verify mobile Status Bar: icon-only Metrics, hidden Online pill
    await expect(page.locator('microtools-status-bar .status-metrics-text')).toBeHidden();
    await expect(page.locator('[data-testid="status-network-pill"]')).toBeHidden();

    // Switch to <textarea> fallback on mobile via Status Bar toggle
    await page.locator('[data-testid="status-editor-mode-btn"]').click();
    await expect(page.locator('[slot="input"] .native-textarea')).toBeVisible();
    await assertWcagAndNoOverflow(page, 'Mobile Data Format Textarea Fallback');

    // Switch to Stacked Mode and verify divider bar
    await page.locator('.mobile-controls-bar .mode-switch-btn').click();
    await expect(page.locator('.layout-stacked')).toBeVisible();
    await expect(page.locator('.stacked-divider')).toBeVisible();
    await assertWcagAndNoOverflow(page, 'Mobile Data Format Stacked');

    // 2. Diff Studio on Mobile (<textarea> fallback + mobile toolbar)
    await page.locator('[data-testid="menubar-explorer-toggle"]').click();
    await page.locator('[data-testid="tool-tree-item-diff-studio"]').click();
    await closeMobileSidebarIfOpen(page);
    await expect(page.locator('.tab-item.active')).toContainText('Diff Studio');
    await expect(page.locator('[data-testid="toggle-inline-view"]')).toBeHidden();
    await assertMinTouchTargets(page, '.diff-toolbar .toolbar-btn');
    await page.locator('[data-testid="status-editor-mode-btn"]').click();
    await expect(page.locator('.native-diff-grid')).toBeVisible();
    await assertWcagAndNoOverflow(page, 'Mobile Diff Studio');

    // 3. Text Transformer Studio on Mobile
    await page.locator('[data-testid="menubar-explorer-toggle"]').click();
    await page.locator('[data-testid="tool-tree-item-text-transformer-studio"]').click();
    await closeMobileSidebarIfOpen(page);
    await expect(page.locator('.tab-item.active')).toContainText('Text Transformer & Decoder');
    await assertWcagAndNoOverflow(page, 'Mobile Text Transformer');

    // 4. Settings on Mobile
    await page.locator('.settings-btn').click();
    await expect(page.locator('microtools-system-view')).toBeVisible();
    await assertWcagAndNoOverflow(page, 'Mobile Settings');

    // 5. Command Palette on Mobile (via menu drawer)
    await page.locator('.mobile-hamburger-btn').click();
    await page.locator('.drawer-item-btn', { hasText: 'Quick Open Tools...' }).click();
    const palette = page.locator('microtools-command-palette .palette-modal');
    await expect(palette).toBeVisible();
    await assertWcagAndNoOverflow(page, 'Mobile Command Palette');
    await page.keyboard.press('Escape');

    errors.assertNoErrors();
  });
});
