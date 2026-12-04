import type { TabStateRegistryService } from '@microtools/core';
import type * as MonacoType from 'monaco-editor';

/**
 * Applies a full-text replacement to a Monaco `ITextModel` via `pushEditOperations()`
 * wrapped in undo boundaries so programmatic mutations and plain-text syncs remain
 * undoable with Ctrl+Z. Falls back to `setValue()` only for minimal test stubs.
 */
export function applyUndoableModelEdit(
  model: MonacoType.editor.ITextModel,
  nextValue: string,
  editor?: MonacoType.editor.ICodeEditor | null,
): void {
  if (model.getValue() === nextValue) {
    return;
  }

  if (
    typeof model.pushEditOperations === 'function' &&
    typeof model.getFullModelRange === 'function'
  ) {
    const beforeCursor = editor?.getSelections?.() ?? null;
    model.pushStackElement?.();
    model.pushEditOperations(
      beforeCursor,
      [
        {
          range: model.getFullModelRange(),
          text: nextValue,
          forceMoveMarkers: true,
        },
      ],
      () => beforeCursor,
    );
    model.pushStackElement?.();
    return;
  }

  model.setValue(nextValue);
}

/**
 * Creates a Monaco `ITextModel` with a tab-scoped URI when `Uri.parse` is available.
 */
export function createMonacoModel(
  monacoApi: typeof MonacoType,
  value: string,
  language: string,
  tabId?: string | null,
  slot?: string,
): MonacoType.editor.ITextModel | null {
  if (typeof monacoApi.editor?.createModel !== 'function') {
    return null;
  }
  const uri =
    tabId && slot && typeof monacoApi.Uri?.parse === 'function'
      ? monacoApi.Uri.parse(
          `inmemory://tab/${encodeURIComponent(tabId)}/${encodeURIComponent(slot)}`,
        )
      : undefined;
  return monacoApi.editor.createModel(value, language, uri);
}

/**
 * Retrieves an existing retained `ITextModel` for `(tabId, slot)` or creates and
 * registers a new one. If an existing model's text differs (e.g. edited in Plain Text),
 * syncs it via `applyUndoableModelEdit()` so prior undo history is preserved.
 */
export function acquireRetainedModel(
  tabStateRegistry: TabStateRegistryService,
  monacoApi: typeof MonacoType,
  tabId: string,
  slot: string,
  value: string,
  language: string,
): MonacoType.editor.ITextModel | null {
  const existing = tabStateRegistry.getTextModel<MonacoType.editor.ITextModel>(tabId, slot);
  if (existing) {
    if (existing.getValue() !== value) {
      applyUndoableModelEdit(existing, value);
    }
    monacoApi.editor?.setModelLanguage?.(existing, language);
    return existing;
  }

  const created = createMonacoModel(monacoApi, value, language, tabId, slot);
  if (created) {
    tabStateRegistry.setTextModel(tabId, slot, created);
  }
  return created;
}
