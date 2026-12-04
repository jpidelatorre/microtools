import { test, expect, Page } from '@playwright/test';
import { attachErrorTrackers } from './helpers';

const SELECT_ALL_KEY = process.platform === 'darwin' ? 'Meta+a' : 'Control+a';
const UNDO_KEY = process.platform === 'darwin' ? 'Meta+z' : 'Control+z';
const REDO_KEY = process.platform === 'darwin' ? 'Meta+Shift+z' : 'Control+y';

async function focusInputMonaco(page: Page): Promise<void> {
  const inputEditor = page.locator('[slot="input"] .monaco-editor');
  await expect(inputEditor).toBeVisible({ timeout: 10000 });
  await inputEditor.locator('.view-lines').click();
}

async function replaceInputMonacoText(page: Page, text: string): Promise<void> {
  await focusInputMonaco(page);
  await page.keyboard.press(SELECT_ALL_KEY);
  await page.keyboard.press('Backspace');
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (i > 0) {
      await page.keyboard.press('Enter');
    }
    await page.keyboard.type(lines[i]);
  }
}

async function getInputMonacoText(page: Page): Promise<string> {
  const text = await page.locator('[slot="input"] .monaco-editor .view-lines').innerText();
  return text
    .replace(/\u00a0/g, ' ')
    .replace(/\r\n/g, '\n')
    .trimEnd();
}

test.describe('Monaco ITextModel Retention & Undoable Edits', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('preserves Monaco undo/redo stack across Workspace Tab switches', async ({ page }) => {
    const errors = attachErrorTrackers(page);

    await replaceInputMonacoText(page, 'hello\nworld');
    await expect.poll(() => getInputMonacoText(page)).toBe('hello\nworld');

    // Switch to Text Transformer tab and back to Data Format Studio
    await page.locator('[data-testid="tool-tree-item-text-transformer-studio"]').click();
    await expect(page.locator('.tab-item.active')).toContainText('Text Transformer & Decoder');

    await page.locator('.tab-item', { hasText: 'Data Format Studio' }).click();
    await expect(page.locator('.tab-item.active')).toContainText('Data Format Studio');

    // Undo and Redo must still work on the retained ITextModel
    await focusInputMonaco(page);
    await page.keyboard.press(UNDO_KEY);
    await expect.poll(() => getInputMonacoText(page)).not.toBe('hello\nworld');

    await page.keyboard.press(REDO_KEY);
    await expect.poll(() => getInputMonacoText(page)).toBe('hello\nworld');

    errors.assertNoErrors();
  });

  test('preserves Monaco undo history across monaco <-> plain mode switches', async ({ page }) => {
    const errors = attachErrorTrackers(page);

    await replaceInputMonacoText(page, 'first\nsecond');
    await expect.poll(() => getInputMonacoText(page)).toBe('first\nsecond');

    // Switch to Plain Text and edit
    await page.locator('[data-testid="status-editor-mode-btn"]').click();
    const textarea = page.locator('[slot="input"] .native-textarea');
    await expect(textarea).toBeVisible();
    await textarea.fill('first\nsecond\nplain-edit');

    // Return to Monaco -> plain edit is synced via pushEditOperations and undoable
    await page.locator('[data-testid="status-editor-mode-btn"]').click();
    await focusInputMonaco(page);
    await expect.poll(() => getInputMonacoText(page)).toBe('first\nsecond\nplain-edit');

    await page.keyboard.press(UNDO_KEY);
    await expect.poll(() => getInputMonacoText(page)).toBe('first\nsecond');

    // Prior Monaco undo history is still intact
    await page.keyboard.press(UNDO_KEY);
    await expect.poll(() => getInputMonacoText(page)).not.toBe('first\nsecond');

    errors.assertNoErrors();
  });

  test('makes Clear Input undoable via Ctrl+Z', async ({ page }) => {
    const errors = attachErrorTrackers(page);

    await replaceInputMonacoText(page, 'keep this input');
    await expect.poll(() => getInputMonacoText(page)).toBe('keep this input');

    // Trigger Clear Current Input via Menu -> View -> Command Palette...
    await page.locator('.top-menu-btn', { hasText: 'View' }).click();
    await page.locator('.menu-item-btn', { hasText: 'Command Palette...' }).click();
    const paletteInput = page.locator('microtools-command-palette .palette-input');
    await expect(paletteInput).toBeVisible();
    await paletteInput.fill('>Clear Current Input');
    await page.keyboard.press('Enter');

    await expect.poll(() => getInputMonacoText(page)).toBe('');

    // Undo restores the cleared text
    await focusInputMonaco(page);
    await page.keyboard.press(UNDO_KEY);
    await expect.poll(() => getInputMonacoText(page)).toBe('keep this input');

    errors.assertNoErrors();
  });
});
