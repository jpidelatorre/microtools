# Research: Serializing Monaco `ITextModel` Undo/Redo and Model State

**Issue:** [#125 — Investigate serializing Monaco ITextModel undo/redo and model state](https://github.com/jpidelatorre/microtools/issues/125)
**Map:** [#124 — Workbench Polish & Tab-Backed History Overhaul](https://github.com/jpidelatorre/microtools/issues/124)
**Monaco version inspected:** `monaco-editor@0.58.0` (`vscodeRef: c132f72ae9f5ff80093e7d722c36f03755865b20`)

---

## Executive Summary

**Do not serialize Monaco's `ITextModel` undo/redo stack to IndexedDB.** Monaco provides **no public API** to export or import undo/redo history (`EditStack` / `UndoRedoService`) or full `ITextModel` snapshots. Its internal undo/redo structures are private, unversioned VS Code internals (`_commandManager`, `_undoRedoService`, `SingleModelEditStackData`) whose binary `ArrayBuffer` format stores full `oldText` + `newText` strings per edit—which would also rapidly breach Microtools' 2 MB per-tab IndexedDB cap (`MAX_TAB_STATE_BYTES`), especially in Diff Studio's dual-model workspace.

**Recommended architecture (Hybrid):**
1. **Same-session tab switching:** Retain live `ITextModel` instances per `tabId` in memory (detached via `editor.setModel(null)` before `editor.dispose()` on unmount, and disposed only when the tab is closed). This preserves 100% of native `Ctrl+Z`/`Ctrl+Y` undo/redo, EOL, indentation options, and decorations with zero private-API coupling.
2. **Cross-session (IndexedDB) persistence:** Persist only public, JSON-safe state: text content (`getValue()`), `selectedLanguage`, `ICodeEditorViewState` / `IDiffEditorViewState` (cursor, scroll, folding), and optionally lightweight public model options (`eol`, `tabSize`, `insertSpaces`).

---

## 1. Public APIs for Saving/Restoring Model State Beyond `saveViewState()` / `restoreViewState()`

### What `saveViewState()` / `restoreViewState()` cover
- `ICodeEditor.saveViewState()` (`node_modules/monaco-editor/esm/vs/editor/browser/widget/codeEditor/codeEditorWidget.js` L730–742) returns `ICodeEditorViewState` (`node_modules/monaco-editor/monaco.d.ts` L2926–2932), which captures **UI/view state only**:
  - `cursorState: ICursorState[]` (selections and cursor positions)
  - `viewState: IViewState` (scroll top/left, first position)
  - `contributionsState: { [id: string]: unknown }` (e.g., code folding state)
- `IDiffEditor.saveViewState()` (`node_modules/monaco-editor/esm/vs/editor/browser/widget/diffEditor/diffEditorWidget.js` L328–336) returns `IDiffEditorViewState` (`monaco.d.ts` L2937–2941): `{ original, modified, modelState }`, where `modelState` serializes diff-specific UI state (such as collapsed unchanged regions).
  - *Note on current Microtools code:* `MonacoDiff.saveViewState()` (`projects/ui/src/lib/monaco/monaco-diff.ts` L395–404) currently calls `getOriginalEditor().saveViewState()` and `getModifiedEditor().saveViewState()` separately rather than `diffEditor.saveViewState()`, so `modelState` is not currently captured.

### What `ITextModel` exposes publicly
`ITextModel` (`monaco.d.ts` L2309–2725) has **no** `saveState()` / `restoreState()` method and **no** public API to read, export, or restore the undo/redo stack. Individual model-level properties must be read/applied piecemeal via public APIs:

| State | Public Getter | Public Setter / Restore | Notes |
|---|---|---|---|
| **Text content** | `getValue()` / `createSnapshot()` (`monaco.d.ts` L2344, L2350) | `createModel(value, ...)` (`monaco.d.ts` L1317) or `setValue(newValue)` (`monaco.d.ts` L2337) | `setValue()` replaces the text buffer and calls `this._commandManager.clear()`, **wiping undo/redo history** (`textModel.js` L343). |
| **Language** | `getLanguageId()` (`monaco.d.ts` L2512) | `monaco.editor.setModelLanguage(model, id)` (`monaco.d.ts` L1322) | Already persisted via `selectedLanguage` in `PersistedTabState`. |
| **EOL sequence** | `getEndOfLineSequence()` / `getEOL()` (`monaco.d.ts` L2393, L2397) | `setEOL(eol)` (non-undoable) or `pushEOL(eol)` (undoable) (`monaco.d.ts` L2649, L2663) | `defaultEOL` is creation-time only (`ITextModelCreationOptions`). |
| **Indentation & options** | `getOptions()` → `TextModelResolvedOptions` (`monaco.d.ts` L2256–2265, L2321) | `updateOptions(newOpts: ITextModelUpdateOptions)` (`monaco.d.ts` L2272–2278, L2621) | Covers `tabSize`, `indentSize`, `insertSpaces`, `trimAutoWhitespace`, `bracketPairColorizationOptions`. |
| **Decorations** | `getAllDecorations(ownerId?, ...)` (`monaco.d.ts` L2585) | `deltaDecorations(oldDecorations, newDecorations, ownerId?)` (`monaco.d.ts` L2535) | Only model-owned decorations (`ownerId === 0`) are portable; editor/marker decorations belong to their respective services. |
| **Undo / Redo** | `canUndo()`, `canRedo()` (`monaco.d.ts` L2672, L2681) | `undo()`, `redo()`, `pushStackElement()`, `popStackElement()` (`monaco.d.ts` L2630–2681) | No way to inspect, serialize, or inject stack elements. |
| **Version IDs** | `getVersionId()`, `getAlternativeVersionId()` (`monaco.d.ts` L2327, L2333) | *None (read-only)* | Internal `_overwriteVersionId` is private (`textModel.js`). |

This aligns with upstream Monaco Editor issues ([#239](https://github.com/microsoft/monaco-editor/issues/239), [#686](https://github.com/microsoft/monaco-editor/issues/686)) confirming there is no public undo/redo serialization API.

---

## 2. How Monaco Stores Undo/Redo Internally & Feasibility of Serialization

### Internal architecture
1. **`TextModel._commandManager`:** Each `TextModel` constructs `this._commandManager = new EditStack(this, this._undoRedoService)` (`node_modules/monaco-editor/esm/vs/editor/common/model/textModel.js` L230).
2. **`UndoRedoService`:** `EditStack` (`node_modules/monaco-editor/esm/vs/editor/common/model/editStack.js` L304–361) does not own the stack arrays; it delegates to the singleton `UndoRedoService` (`node_modules/monaco-editor/esm/vs/platform/undoRedo/common/undoRedoService.js` L352–), which stores `this._editStacks: Map<string, ResourceEditStack>` keyed by `model.uri.toString()`.
3. **`ResourceEditStack`:** Holds `_past: StackElement[]` and `_future: StackElement[]` (`undoRedoService.js` L142–290). Each `ResourceStackElement.actual` is a `SingleModelEditStackElement` (or `MultiModelEditStackElement` for multi-resource edits).
4. **Internal binary serialization (`SingleModelEditStackData`):** When an edit element is closed (`close()`), `SingleModelEditStackData.serialize()` (`editStack.js` L76–106) packs:
   - `beforeVersionId` (4B), `afterVersionId` (4B), `beforeEOL` (1B), `afterEOL` (1B)
   - `beforeCursorState` and `afterCursorState` (`Selection[]`, 4B count + 16B per selection)
   - `changes: TextChange[]` (`node_modules/monaco-editor/esm/vs/editor/common/core/textChange.js` L59–73), where each `TextChange` writes `oldPosition` (4B), `newPosition` (4B), and **both `oldText` and `newText` as UTF-16LE** (`4 + 2 * str.length` bytes each).

### Why serializing it is NOT feasible without brittle private-API coupling
- **Zero public surface:** `_commandManager`, `_undoRedoService`, `_editStacks`, `ResourceEditStack._past`/`_future`, `SingleModelEditStackData`, `TextModel._applyUndo`/`_applyRedo`, and `_overwriteVersionId` are all unexported internal symbols omitted from `monaco.d.ts`.
- **Upgrade fragility:** `monaco-editor` bundles VS Code's internal editor core directly (`vscodeRef: c132f72ae9f5ff80093e7d722c36f03755865b20` in `0.58.0`). Any minor Monaco upgrade can rename or reshape `SingleModelEditStackData`'s binary layout or `UndoRedoService` internals without notice.
- **Hidden coupling & invariants:** Restoring elements requires re-binding `model` references (`setModel`), matching `versionId` / `alternativeVersionId` invariants, and handling `MultiModelEditStackElement` / `UndoRedoGroup` / `UndoRedoSource` state.
- **Note on `ModelService` closed-file undo cache:** `ModelService` (`node_modules/monaco-editor/esm/vs/editor/common/services/modelService.js` L61, L316–360) has an internal `MAX_MEMORY_FOR_CLOSED_FILES_UNDO_STACK = 20 * 1024 * 1024` (20 MB) in-memory cache for disposed models, **but** it only retains undo stacks when `_schemaShouldMaintainUndoRedoElements(resource)` returns `true` (`file:`, `vscode-remote:`, `vscode-userdata:`, `vscode-notebook-cell:`, `fake-fs:`). For default `inmemory:` URIs created by `monaco.editor.createModel(value, language)`, `dispose()` triggers `restoreSnapshot(initialUndoRedoSnapshot)` and discards the undo stack.

---

## 3. Alternatives Evaluated

### Option A: Retain in-memory `ITextModel` instances per `tabId` (same-session restore)
- **Mechanism:** Maintain a `Map<string, ITextModel>` (or `{ original: ITextModel; modified: ITextModel }` for Diff Studio) keyed by `tabId`, creating each model with a unique URI (`monaco.Uri.parse(\`inmemory://tab/${tabId}/...\`)`). On tab switch / component unmount, detach the model (`editor.setModel(null)`) *before* calling `editor.dispose()`, keeping the `ITextModel` alive in the registry. Dispose the `ITextModel` only when the tab is closed (or evicted by an optional LRU cap).
  - *Current gap in Microtools:* `MonacoDiff.cleanupMonaco()` (`projects/ui/src/lib/monaco/monaco-diff.ts` L438–448) explicitly disposes `originalModel` and `modifiedModel` on every unmount, and `MonacoEditor.initMonaco()` (`projects/ui/src/lib/monaco/monaco-editor.ts` L167–175) lets `monaco.editor.create` implicitly own and dispose the model.
- **Pros:** Uses 100% public APIs (`createModel`, `setModel`, `dispose`); preserves full native `Ctrl+Z`/`Ctrl+Y` undo/redo, EOL, indentation options, and decorations across tab switches; instant tab switch without re-parsing text.
- **Cons:** Same-session only—does not survive a full browser reload.

### Option B: Custom application-level undo snapshot history
- **Mechanism:** Record `{ value, selection, timestamp }` snapshots or text diffs in `TabState` / IndexedDB and override Monaco's undo/redo keybindings.
- **Pros:** Survives page reloads.
- **Cons:** Breaks Monaco's native typing coalescing (`EditStack.append` / `compressConsecutiveTextChanges`), multi-cursor `Selection[]` restoration, and `pushStackElement` boundaries; adds significant complexity and storage overhead.

### Option C: Hybrid (Recommended)
- **Same-session:** Retain `ITextModel` instances per `tabId` in memory (Option A) so tab switching is completely lossless.
- **Cross-session (IndexedDB):** Persist `values` (text), `selectedLanguage`, `ICodeEditorViewState` / `IDiffEditorViewState`, and optionally public model options (`eol`, `tabSize`, `insertSpaces`). On reload, recreate the `ITextModel`, apply `updateOptions` / `setEOL`, and `restoreViewState()`.

---

## 4. Payload Size Interaction with `MAX_TAB_STATE_BYTES` (2 MB) and Diff Studio

- **Microtools' 2 MB cap:** `StorageService.saveTabState()` (`projects/core/src/lib/storage.service.ts` L5, L254–260) serializes the entire `PersistedTabState` record (`{ tabId, toolId, values, selectedLanguage, updatedAt }`) via `JSON.stringify(record)` and rejects the **entire** save if `textEncoder.encode(...).length > MAX_TAB_STATE_BYTES` (`2 * 1024 * 1024` bytes), logging a warning in `WorkspaceSessionService.persistTabState()` (`projects/core/src/lib/workspace/workspace-session.service.ts` L466–474).
- **Impact of serializing undo/redo:**
  - Each `SingleModelEditStackData` stores **both** `oldText` and `newText` in UTF-16LE (`textChange.js` L41–42). A single format, paste, or replace-all operation on a 500 KB document produces ~1 MB of binary undo data (~1.33 MB if base64-encoded for JSON), and a normal editing session with dozens of undo steps can easily exceed 2 MB on its own—causing `saveTabState()` to drop persistence for the whole tab.
- **Diff Studio (`original` + `modified`) multiplier:**
  - `DiffStudioWorkspace` (`projects/tools/src/lib/diff-studio/diff-studio-workspace.ts` L155–171) stores **two** full-text inputs (`originalText` + `modifiedText` in `values`) and **two** `ITextModel` instances (`monaco-diff.ts` L96–97).
  - That already doubles the content footprint against the shared 2 MB per-tab cap (~1 MB max per pane before JSON overhead). Adding two undo stacks plus two `ICodeEditorViewState` objects (which include folding ranges in `contributionsState`) would push Diff Studio past 2 MB at modest (~300–500 KB) document sizes.
- **Takeaway:** Keeping `ITextModel` undo stacks in memory per `tabId` and persisting only text + lightweight metadata/viewState keeps IndexedDB payloads predictable and within the 2 MB cap.
