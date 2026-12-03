# Specification: Tool UI Refactoring & IDE Design System Alignment

## Overview

This specification establishes the architectural, structural, and visual guidelines for refactoring all microtools (Data Format Studio, Text Transformer Studio, Code and Text Diff Studio, and future extensions) to align seamlessly with the Microtools IDE design system.

The refactored design eliminates legacy card-style floating wrappers, in-editor tool headers, hardcoded Tailwind/Slate colors, and rounded borders. In their place, tools adopt a full-bleed, edge-to-edge layout with zero border-radius, standardized `--ide-*` theme tokens across dark (`vs-dark`), light (`vs-light`), and high-contrast (`hc-black`) modes, and compact IDE-native pane headers and toolbars.

---

## Architectural & Visual Hierarchy

```mermaid
graph TD
  WorkspaceStrip["Workspace Tab Strip (Active Tab Indicator)"] --> Workspace["Full-Bleed Active Tool Workspace (0px padding / 0px radius)"]
  Workspace --> OptionsToolbar["Top Options Toolbar (32px, var(--ide-bg-sidebar))"]
  Workspace --> ErrorBanner["Diagnostics Alert Strip (Flush 24px, semantic tokens)"]
  Workspace --> PanesContainer["Panes Layout (Side-by-Side / Stacked / Single)"]
  PanesContainer --> InputPane["Input Pane (24px Header + Flush Monaco Editor)"]
  PanesContainer --> OutputPane["Output Pane (24px Header + Flush Monaco Editor)"]
  Workspace --> StatusBar["Fixed Status Bar Footer (Active Tool & Status Indicators)"]
```

---

## Core Layout & Structural Requirements

### 1. Full-Bleed Workspace Container

- **Container Bounds**:
  - `.app-main` and `.active-tool-workspace` must have `padding: 0`, `margin: 0`, `border-radius: 0`, and `border: none`.
  - The tool workspace mounts flush beneath the Workspace Tab Strip.
  - All dividing lines between workspace regions use `1px solid var(--ide-border)`.

### 2. Elimination of In-Editor Tool Headers

- The `.tool-meta-header` component (including tool icon, `<h2>` title, description text, and category badge) is removed from the DOM.
- **Identity & Context**:
  - The tool's icon and title are displayed in the active **Workspace Tab**.
  - Active tool status and category metadata are displayed in the **Status Bar**.
  - Accessible label `aria-label="<Tool Name> workspace"` is applied to the workspace container.

### 3. Top Options Toolbar (`.shell-options-bar`)

- **Dimensions**: Fixed `32px` single-row flex strip with horizontal scroll (`overflow-x: auto; overflow-y: hidden;`).
- **Visuals**:
  - `background: var(--ide-bg-sidebar)`
  - `border-bottom: 1px solid var(--ide-border)`
  - `padding: 0 12px; gap: 12px;`
- **Control Groups**:
  - Inline label + input pairs (`display: flex; align-items: center; gap: 6px;`).
  - Label: `font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: var(--ide-fg-secondary);`.
  - Inputs & Selects: `height: 22px; font-size: 12px; border-radius: 2px; border: 1px solid var(--ide-border); background: var(--ide-bg-app); color: var(--ide-fg-primary); padding: 0 6px;`.
  - Focus Ring: `outline: 1px solid var(--ide-focus-ring); border-color: var(--ide-accent);`.

### 4. Pane Headers (`.pane-header`) & Editor Bodies

- **Pane Headers**:
  - Exact `24px` height flex strip (`padding: 0 8px; display: flex; align-items: center; justify-content: space-between;`).
  - `background: var(--ide-bg-sidebar); border-bottom: 1px solid var(--ide-border);`.
  - Typography: `font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: var(--ide-fg-secondary);`.
  - Header actions: Right-aligned `20x20px` icon buttons for pane actions (Copy Output, Clear Input, Wrap Lines).
- **Pane Bodies**:
  - `padding: 0; margin: 0; background: var(--ide-bg-workspace); flex: 1; min-height: 0; overflow: hidden;`.
  - Monaco editors mount flush directly beneath the pane header without inner margins.

---

## Tool-Specific Implementations

### 1. Data Format Studio (`text-data-studio`)

- **Options Toolbar**:
  - Input Format selector + auto-detect status badge (`.detected-badge`).
  - Output Format selector (`JSON`, `YAML`, `TOML`, `CSV`, `XML`).
  - Operation selector (`Format`, `Minify`, `Convert`, `Tree View`).
  - Indent Size selector (`2 Spaces`, `4 Spaces`).
- **Detected Badge**:
  - `font-size: 10px; font-weight: 700; padding: 1px 6px; border-radius: 2px; background: var(--ide-bg-selected); color: var(--ide-accent); border: 1px solid var(--ide-border-active);`.

### 2. Text Transformer & Decoder Studio (`text-transformer-studio`)

- **Options Toolbar**:
  - Transform Category selector (`Case Converter`, `Encoder / Decoder`, `JWT Inspector`).
  - Conditional sub-controls:
    - Case Style selector (`camelCase`, `snake_case`, `kebab-case`, etc.).
    - Codec selector (`Base64`, `URL Encode`, `Hex`, `HTML Entities`).
    - Action mode toggle (`Encode` / `Decode`).

### 3. Code & Text Diff Studio (`diff-studio`)

- **Dual Input Columns**:
  - Input pane divides into "Original (Before)" and "Modified (After)" sub-columns separated by a 1px solid `var(--ide-border)` divider.
  - Column headers: `22px` height uppercase strips (`background: var(--ide-bg-sidebar); border-bottom: 1px solid var(--ide-border); color: var(--ide-fg-secondary); font-size: 11px;`).
- **Options Toolbar**:
  - Left: Preprocessing filter checkboxes (`Ignore Whitespace`, `Ignore Case`, `Trim Lines`) + `22px` "⇄ Swap" button.
  - Right: Stat badges:
    - `+N added`: `font-size: 11px; font-weight: 700; padding: 1px 6px; border-radius: 2px; background: rgba(34, 197, 94, 0.15); color: #4ade80; border: 1px solid rgba(34, 197, 94, 0.3);`.
    - `-N removed`: `font-size: 11px; font-weight: 700; padding: 1px 6px; border-radius: 2px; background: rgba(239, 68, 68, 0.15); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.3);`.
    - `X% match`: `font-size: 11px; font-weight: 700; padding: 1px 6px; border-radius: 2px; background: var(--ide-bg-selected); color: var(--ide-accent); border: 1px solid var(--ide-border-active);`.

---

## Theme Token Standardization

| Element / Surface          | CSS Token                 | `vs-dark`                 | `vs-light` | `hc-black` |
| :------------------------- | :------------------------ | :------------------------ | :--------- | :--------- |
| Workspace Background       | `var(--ide-bg-workspace)` | `#181818`                 | `#ffffff`  | `#000000`  |
| Pane Headers / Options Bar | `var(--ide-bg-sidebar)`   | `#1f1f1f`                 | `#f3f3f3`  | `#000000`  |
| Form Input Background      | `var(--ide-bg-app)`       | `#181818`                 | `#ffffff`  | `#000000`  |
| Border Dividers            | `var(--ide-border)`       | `#2d2d2d`                 | `#e4e4e4`  | `#6fc3df`  |
| Active Accent / Highlight  | `var(--ide-accent)`       | `#007acc`                 | `#007acc`  | `#f38518`  |
| Primary Text               | `var(--ide-fg-primary)`   | `#cccccc`                 | `#333333`  | `#ffffff`  |
| Secondary Labels           | `var(--ide-fg-secondary)` | `#999999`                 | `#616161`  | `#ffffff`  |
| Error Banner Background    | `--ide-error-bg`          | `rgba(239, 68, 68, 0.15)` | `#fef2f2`  | `#000000`  |
| Error Banner Border        | `--ide-error-border`      | `rgba(239, 68, 68, 0.4)`  | `#f87171`  | `#ff5555`  |
| Error Banner Foreground    | `--ide-error-fg`          | `#fca5a5`                 | `#991b1b`  | `#ff5555`  |

---

## Responsive Mobile & Tablet Strategy

```mermaid
graph TD
  ViewportCheck{"Viewport Width"}
  ViewportCheck -->|>= 1024px Desktop| DesktopLayout["Side-by-Side Mode (Continuous Splitter, Persistent Panes)"]
  ViewportCheck -->|768px - 1023px Tablet| TabletLayout["Side-by-Side Mode (Docked Panes, Overlay Sidebar)"]
  ViewportCheck -->|< 768px Mobile| MobileLayout["Single Pane / Stacked Mode (36px Mobile Control Bar)"]
```

### Mobile Layout Adjustments (`< 768px`)

1. **Mobile Controls Bar (`.mobile-controls-bar`)**:
   - `36px` flush top bar with `background: var(--ide-bg-sidebar); border-bottom: 1px solid var(--ide-border); padding: 0 8px;`.
   - Displays 3-segment view switch (`Input`, `Options`, `Output`) in Single Pane mode.
   - Displays `28px` Mode Switcher button (`⬍ Stacked` / `⧉ Single`) with 44px touch targets.
2. **Stacked Mode Panes (`.layout-stacked`)**:
   - `padding: 0; gap: 0; background: var(--ide-bg-workspace);`.
   - Panes render flush with `border-bottom: 1px solid var(--ide-border); min-height: 220px; border-radius: 0;`.
3. **Single Pane Mode (`.layout-single`)**:
   - Active view fills 100% height and width without margins or border wraps.
