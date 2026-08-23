# Unified Diff Studio Specification

## Overview

This specification establishes the architecture for a unified, edge-to-edge Monaco Diff Editor in **Diff Studio**. Instead of segregating input and output across dual panes or top-down split containers, Diff Studio mounts a single, bidirectional Monaco Diff Editor instance directly beneath a standardized 32px options toolbar.

```mermaid
graph TD
  subgraph DiffStudioWorkspace["Unified Diff Studio Workspace"]
    TB["32px Options Toolbar<br/>(Split/Inline Toggle | Ignore Trim Whitespace | Swap | Stepper ▲/▼ | Sync Scroll | Export Diff | Stats)"]
    MDE["Single Monaco Diff Editor Instance (100% Height & Width)<br/>Left: Original Model (Editable) | Right: Modified Model (Editable)"]
    TB --> MDE
  end
```

---

## 1. Workspace Host Architecture

### 1.1 Tool Definition Workspace Extension (`MicrotoolDefinition`)

In `projects/plugin-sdk/src/lib/models.ts`:

```typescript
export type WorkspaceType = 'dual-editor' | 'diff-editor' | 'custom';

export interface MicrotoolDefinition<TInput = any, TOutput = any> {
  // ...
  workspaceType?: WorkspaceType;
}
```

- `text-data-studio`: `workspaceType: 'dual-editor'` (Uses `microtools-shell` with Input & Output panes).
- `text-transformer-studio`: `workspaceType: 'dual-editor'`.
- `diff-studio`: `workspaceType: 'diff-editor'` (Mounts single full-bleed `microtools-monaco-diff`).

### 1.2 Full-Bleed Layout

- When `tool.workspaceType === 'diff-editor'`, the outer workspace container bypasses dual-pane shell wrappers and headers, rendering:
  1. Top `32px` Options Toolbar (`.shell-options-bar`) with flush borders (`1px solid var(--ide-border)`).
  2. Full-bleed `microtools-monaco-diff` taking 100% remaining height and width with `0px` margin and `0px` border radius.

---

## 2. Monaco Diff Component Architecture (`MonacoDiffComponent`)

### 2.1 Component Inputs & Signals

```typescript
@Component({
  selector: 'microtools-monaco-diff',
  // ...
})
export class MonacoDiffComponent {
  /** Original (left) text model content */
  readonly original = model<string>('');

  /** Modified (right) text model content */
  readonly modified = model<string>('');

  /** Editor syntax language */
  readonly language = input<string>('plaintext');

  /** Comparison mode: true for side-by-side, false for unified inline */
  readonly renderSideBySide = input<boolean>(true);

  /** Whether to ignore trailing/leading whitespace differences */
  readonly ignoreTrimWhitespace = input<boolean>(true);

  /** Whether scrolling is synchronized across original and modified views */
  readonly syncScroll = input<boolean>(true);

  /** Read-only mode override (defaults to false for bidirectional editing) */
  readonly readOnly = input<boolean>(false);
}
```

### 2.2 Bidirectional Live Editing

- `originalEditable: true` and `readOnly: false`.
- Direct user typing in the Original pane emits updates to `original` signal via `originalModel.onDidChangeContent()`.
- Direct user typing in the Modified pane emits updates to `modified` signal via `modifiedModel.onDidChangeContent()`.
- Diff computations and inline decorations update reactively with zero debounce delay.

### 2.3 Reactive Configuration Updates

- Changes to `renderSideBySide`, `ignoreTrimWhitespace`, or `syncScroll` invoke:

  ```typescript
  this.diffEditorInstance.updateOptions({
    renderSideBySide: this.renderSideBySide(),
    ignoreTrimWhitespace: this.ignoreTrimWhitespace(),
    enableSplitViewResizing: true,
  });
  ```

  Editor models and undo history are preserved without recreation.

---

## 3. Options Toolbar Controls & Actions

The 32px options toolbar contains the following controls from left to right:

```mermaid
graph LR
  A["⧉ Split / ☰ Inline (22px Segmented)"] --> B["Ignore Trim Whitespace (Checkbox)"]
  B --> C["⇄ Swap (22px Button)"]
  C --> D["▲ / ▼ Stepper (22px Nav Buttons)"]
  D --> E["Diff X of Y (HUD Badge)"]
  E --> F["🔗 Sync Scroll (22px Toggle)"]
  F --> G["Export Diff (💾 .patch / 📋 Copy)"]
  G --> H["+N / -N / Match% (Stat Badges)"]
```

### 3.1 Comparison Mode Segmented Toggle

- Segmented button pair:
  - `⧉ Split`: `renderSideBySide = true`
  - `☰ Inline`: `renderSideBySide = false`
- `22px` height with `var(--ide-accent)` active indicator.

### 3.2 Whitespace Toggling

- Checkbox toggle labeled `Ignore Whitespace` updating `ignoreTrimWhitespace` option.

### 3.3 Source Swapping

- Action button: `⇄ Swap`
- Swaps `original` and `modified` strings, triggering instant diff reversal.

### 3.4 Change Stepper Navigation HUD

- Integrates `monaco.editor.createDiffNavigator(diffEditor, { followsCaret: true, ignoreCharChanges: false })`.
- Stepper buttons:
  - `▲ Prev` (`navigator.previous()`, keyboard shortcut `Shift+F7`)
  - `▼ Next` (`navigator.next()`, keyboard shortcut `F7`)
- Change Index indicator: `Diff X of Y` (e.g., `Diff 1 of 5`).

### 3.5 Synchronized Scrolling Toggle

- Button `🔗 Sync Scroll` (active by default).

### 3.6 Export Diff / Patch Engine

- Uses `diff.createTwoFilesPatch('original', 'modified', originalText, modifiedText, '', '', { context: 3 })`.
- Produces GNU unified patch format.
- Actions:
  - `💾 Download .patch`: Triggers file download of `changes.patch`.
  - `📋 Copy Patch`: Copies unified patch string to system clipboard.

### 3.7 Diff Statistics Badges

- `+N added`: Green badge (`#4ade80`).
- `-N removed`: Red badge (`#f87171`).
- `X% match`: Accent badge (`var(--ide-accent)`).

---

## 4. Mobile & Fallback Adaptations

- **Mobile Viewport (< 768px)**:
  - Auto-switches to unified inline diff view (`renderSideBySide: false`) to ensure optimal readability on narrow screens.
  - 32px options toolbar scrolls horizontally with `overflow-x: auto` and `flex-shrink: 0`.
- **Plain Text Fallback**:
  - When Monaco is loading or in headless testing environments, renders a dual-textarea side-by-side grid with full reactive synchronization.
