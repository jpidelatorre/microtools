import { test, expect } from '@playwright/test';
import { attachErrorTrackers } from './helpers';

test.describe('Studios Full Feature Seam (Real Monaco & Registries)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('Diff Studio: real editor.worker diff highlights, Side-by-Side/Inline, F7/Shift+F7, Swap/Clear, Filtered View & .patch export', async ({
    page,
    context,
  }) => {
    const errors = attachErrorTrackers(page);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);

    await page.locator('[data-testid="tool-tree-item-diff-studio"]').click();
    await expect(page.locator('.tab-item.active')).toContainText('Diff Studio');

    // Wait for real Monaco diff editor to mount and compute diff via editor.worker
    const diffEditor = page.locator('.monaco-diff-editor');
    await expect(diffEditor).toBeVisible({ timeout: 15000 });
    await expect(diffEditor.locator('.view-lines').first()).toBeVisible({ timeout: 15000 });

    // Wait for hunk counter to reflect computed changes (1 / N or 0 / N -> default sample has changes)
    const hunkCounter = page.locator('.hunk-counter');
    await expect(hunkCounter).toContainText(/\/\s*[1-9]\d*/, { timeout: 15000 });

    // Real diff highlights rendered by Monaco
    const diffHighlights = diffEditor.locator('.line-insert, .line-delete, .cdr');
    await expect(diffHighlights.first()).toBeVisible({ timeout: 10000 });

    // Toggle Side-by-Side / Inline
    const toggleInlineBtn = page.locator('[data-testid="toggle-inline-view"]');
    await expect(toggleInlineBtn).toHaveAttribute('aria-pressed', 'false');
    await toggleInlineBtn.click();
    await expect(toggleInlineBtn).toHaveAttribute('aria-pressed', 'true');
    await toggleInlineBtn.click();
    await expect(toggleInlineBtn).toHaveAttribute('aria-pressed', 'false');

    // Prev / Next hunk navigation buttons + F7 / Shift+F7
    const nextBtn = page.locator('[data-testid="next-hunk"]');
    const prevBtn = page.locator('[data-testid="prev-hunk"]');
    await nextBtn.click();
    await expect(hunkCounter).toContainText(/^[1-9]\d*\s*\/\s*[1-9]\d*$/);
    await prevBtn.click();

    await diffEditor.locator('.view-lines').first().click();
    await page.keyboard.press('F7');
    await page.keyboard.press('Shift+F7');

    // Filtered View banner + Clear Filters focus restoration
    const ignoreCasingCheckbox = page.locator('input[data-filter-id="ignoreCase"]');
    await ignoreCasingCheckbox.check();
    const banner = page.locator('.filtered-view-banner');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('Filtered View (Read-Only)');

    const clearFiltersBtn = page.locator('[data-testid="clear-filters-btn"]');
    await clearFiltersBtn.click();
    await expect(banner).toBeHidden();
    // Focus should be restored inside the diff editor
    await expect
      .poll(() =>
        page.evaluate(() => Boolean(document.activeElement?.closest('microtools-monaco-diff'))),
      )
      .toBe(true);

    // Copy Patch & Download .patch
    await page.locator('[data-testid="copy-patch"]').click();
    const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboardText).toContain('---');
    expect(clipboardText).toContain('+++');

    const downloadPromise = page.waitForEvent('download');
    await page.locator('[data-testid="download-patch"]').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.patch$/);

    // Swap & Clear
    await page.locator('[data-testid="swap-diff"]').click();
    await page.locator('[data-testid="clear-diff"]').click();
    await expect(hunkCounter).toContainText('0 / 0');

    errors.assertNoErrors();
  });

  test('Data Format Studio: TOML 1.1 format/minify + .mtk* Monarch tokens, conversions, TreeView keyboard nav, inline badge & Problems', async ({
    page,
  }) => {
    const errors = attachErrorTrackers(page);

    await page.locator('[data-testid="tool-tree-item-text-data-studio"]').click();
    await expect(page.locator('.tab-item.active')).toContainText('Data Format Studio');

    // Status Bar auto-detected JSON indicator
    const inputLangBtn = page.locator('[data-testid="status-input-language-btn"]');
    await expect(inputLangBtn).toBeVisible();
    await expect(inputLangBtn).toContainText('⚡ JSON');

    // Real Monaco Monarch token spans (.mtk*) on initial JSON
    const inputMonaco = page.locator('[slot="input"] .monaco-editor');
    await expect(
      inputMonaco.locator('.mtk1, .mtk5, .mtk6, .mtk7, .mtk8, .mtk9').first(),
    ).toBeVisible({
      timeout: 15000,
    });

    // Convert JSON -> TOML via Status Bar Output Format picker, then switch to native fallback
    await page.locator('[data-testid="status-output-language-btn"]').click();
    await page
      .locator('microtools-language-selector-dialog .lang-item', { hasText: 'TOML' })
      .click();
    const outputMonaco = page.locator('[slot="output"] .monaco-editor');
    await expect(outputMonaco.locator('[class*="mtk"]').first()).toBeVisible({ timeout: 10000 });

    // Switch tab to native fallback to test exact TOML 1.1 format/minify and XML/YAML conversions
    await page.locator('[data-testid="status-editor-mode-btn"]').click();
    const inputArea = page.locator('[slot="input"] .native-textarea');
    const outputArea = page.locator('[slot="output"] .native-textarea');

    const tomlSample = `# config\n[server]\nhost = "localhost"\nports = [ 8080, 8443 ]\nmeta = { env = "prod", debug = false }`;
    await page.locator('[data-testid="status-input-language-btn"]').click();
    await page
      .locator('microtools-language-selector-dialog .lang-item', { hasText: 'TOML' })
      .click();
    await page.locator('[data-testid="status-output-language-btn"]').click();
    await page
      .locator('microtools-language-selector-dialog .lang-item', { hasText: 'Same as Input' })
      .click();
    await inputArea.fill(tomlSample);

    // Format (Beautify) expands inline table
    await page.locator('select[aria-label="Data Operation"]').selectOption('format');
    await expect(outputArea).toHaveValue(/\[server\]/);
    await expect(outputArea).toHaveValue(/# config/);

    // Minify compacts inline table while preserving comment
    await page.locator('select[aria-label="Data Operation"]').selectOption('minify');
    await expect(outputArea).toHaveValue(/# config/);
    await expect(outputArea).toHaveValue(/\{env="prod",debug=false\}/);

    // Convert TOML -> XML
    await page.locator('[data-testid="status-output-language-btn"]').click();
    await page
      .locator('microtools-language-selector-dialog .lang-item', { hasText: 'XML' })
      .click();
    await expect(outputArea).toHaveValue(/<server>/);

    // TreeView rendering + WAI-ARIA keyboard nav
    await page.locator('[data-testid="status-output-language-btn"]').click();
    await page
      .locator('microtools-language-selector-dialog .lang-item', { hasText: 'Tree View' })
      .click();
    const treeRoot = page.locator('microtools-tree-view .tree-view-root');
    await expect(treeRoot).toBeVisible();
    const firstTreeItem = treeRoot.locator('[role="treeitem"]').first();
    await expect(firstTreeItem).toBeVisible();
    await firstTreeItem.focus();
    await expect(firstTreeItem).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('ArrowLeft');
    await expect(firstTreeItem).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('ArrowRight');
    await expect(firstTreeItem).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('End');
    await page.keyboard.press('Home');
    await expect(firstTreeItem).toBeFocused();

    // Validation errors populate Auxiliary Panel Problems
    await page.locator('[data-testid="status-input-language-btn"]').click();
    await page
      .locator('microtools-language-selector-dialog .lang-item', { hasText: 'JSON' })
      .click();
    await inputArea.fill('{ "broken": ');
    const problemsBtn = page.locator('button[title*="Toggle Problems"]');
    await expect(problemsBtn).toContainText(/[1-9]\d*\s+Problems/);
    await problemsBtn.click();
    const auxPanel = page.locator('microtools-auxiliary-panel');
    await expect(auxPanel).toBeVisible();
    await expect(auxPanel.locator('.problem-item').first()).toBeVisible();

    errors.assertNoErrors();
  });

  test('Text Transformer Studio: All Case Styles cards, Line Utilities, Base64URL codec & JWT TokenInspectorView', async ({
    page,
  }) => {
    const errors = attachErrorTrackers(page);

    await page.locator('[data-testid="tool-tree-item-text-transformer-studio"]').click();
    await expect(page.locator('.tab-item.active')).toContainText('Text Transformer & Decoder');

    // Switch tab to native textarea for deterministic input & output
    await page.locator('[data-testid="status-editor-mode-btn"]').click();
    const inputArea = page.locator('[slot="input"] .native-textarea');

    // 1. All Case Styles preview cards
    await inputArea.fill('hello world');
    await page.locator('select[aria-label="Case Style"]').selectOption('all');
    const caseView = page.locator('microtools-all-case-styles-view');
    await expect(caseView).toBeVisible();
    await expect(caseView.locator('.case-card')).toHaveCount(9);
    await expect(caseView).toContainText('helloWorld');
    await expect(caseView).toContainText('hello-world');

    // 2. Line Utilities
    await page.locator('select[aria-label="Transform Category"]').selectOption('line');
    await page.locator('select[aria-label="Line Utility"]').selectOption('sort-asc');
    const outputArea = page.locator('[slot="output"] .native-textarea');
    await inputArea.fill('cherry\napple\nbanana');
    await expect(outputArea).toHaveValue('apple\nbanana\ncherry');

    // 3. Base64URL (URL-Safe) codec
    await page.locator('select[aria-label="Transform Category"]').selectOption('codec');
    await page.locator('select[aria-label="Codec Format"]').selectOption('base64url');
    await page.locator('select[aria-label="Codec Direction"]').selectOption('encode');
    await inputArea.fill('subjects?_d=1+2/3');
    await expect(outputArea).toHaveValue('c3ViamVjdHM_X2Q9MSsyLzM');

    // 4. JWT TokenInspectorView: Visual Cards / Raw JSON toggle + expiry badge
    await page.locator('select[aria-label="Transform Category"]').selectOption('token');
    // Build an expired JWT: {"alg":"HS256","typ":"JWT"}.{"sub":"123","exp":1516239022}.sig
    const expiredJwt =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMiLCJleHAiOjE1MTYyMzkwMjJ9.signature';
    await inputArea.fill(expiredJwt);

    const tokenView = page.locator('microtools-token-inspector-view');
    await expect(tokenView).toBeVisible();
    await expect(tokenView.locator('.validity-banner')).toHaveAttribute('data-status', 'expired');
    await expect(tokenView.locator('.token-card')).toHaveCount(2);

    // Toggle to Raw JSON
    await page.locator('select[aria-label="View Mode"]').selectOption('raw');
    await expect(tokenView).toBeHidden();
    await expect(outputArea).toHaveValue(/"sub": "123"/);

    errors.assertNoErrors();
  });
});
