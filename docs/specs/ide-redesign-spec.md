# Microtools IDE Redesign Specification

## Overview

This specification establishes the architecture, visual hierarchy, layout grid, component contracts, state model, keyboard navigation registry, and responsive adaptation strategies for transforming Microtools into an IDE-like desktop and mobile experience.

All data transformations remain client-side and offline-first with zero telemetry.

## System Architecture

The Microtools IDE interface is structured around a full-bleed CSS Grid layout dividing the viewport into discrete panel surfaces:

```mermaid
graph TD
    subgraph Viewport ["Full-Bleed Viewport (100dvh)"]
        MB["Menu Bar (Top)"]
        AB["Activity Bar (Left Rail)"]
        SB["Primary Side Bar (Collapsible Explorer)"]
        TW["Tabbed Workspace (Editor Panes)"]
        AP["Auxiliary Panel (Collapsible Drawer)"]
        ST["Status Bar (Bottom Footer)"]
        CP["Command Palette (Modal Overlay)"]
    end

    MB --> TW
    AB --> SB
    SB --> TW
    TW --> AP
    TW --> ST
    CP --> TW
```

## Viewport Layout Grid

The shell uses a fixed `100dvh` CSS Grid container with window-level scrollbars disabled (`overflow: hidden`). Internal panels manage their own scroll boundaries.

```mermaid
classDiagram
    class IDEShellGrid {
        +height: 100dvh
        +width: 100vw
        +grid-template-rows: 35px 1fr 24px
        +grid-template-columns: 48px auto 1fr
    }
```

### Grid Areas

| Area Name     | Component        | Sizing & Resizing Rules                                                 |
| :------------ | :--------------- | :---------------------------------------------------------------------- |
| `menu`        | Menu Bar         | Fixed height `35px`, spans `100vw`                                      |
| `activitybar` | Activity Bar     | Fixed width `48px` on desktop; collapses to bottom rail on mobile       |
| `sidebar`     | Primary Side Bar | Default width `260px`, min `180px`, max `45%`. Snap threshold `< 140px` |
| `workspace`   | Tabbed Workspace | Fluid `1fr` height and width                                            |
| `auxiliary`   | Auxiliary Panel  | Default height `160px`, min `100px`, max `50%`. Snap threshold `< 80px` |
| `statusbar`   | Status Bar       | Fixed height `24px`, spans `100vw`                                      |

## Component Architecture

### 1. Menu Bar

The Menu Bar exposes application actions single-sourced from the Action Catalog.

- **Desktop Presentation**: 5 top-level menus (**File**, **Edit**, **Tools**, **View**, **Help**).
- **Signal-Driven Enabling**: Menus dynamically evaluate active state signals (`hasActiveTab`, `hasActiveOutput`, `canUndo`) on open to set `aria-disabled` states.
- **Mobile Adaptation**: On viewports `< 768px`, collapses into a top-left hamburger / application logo button that triggers a slide-out navigation sheet.

### 2. Activity Bar

A slim vertical icon strip positioned on the outer edge.

- **Primary Actions**: Tool Explorer (`📂`), Favorites & History (`⭐`), Workspace Settings (`⚙️`).
- **Interaction**: Clicking an active icon collapses the Primary Side Bar; clicking an inactive icon switches the view and expands the Side Bar.

### 3. Primary Side Bar

The collapsible container hosting primary tool discovery, categorization, search filtering, and history.

- **Splitter Mechanics**: Continuous horizontal drag handle with smooth CSS transition. Double-clicking splitter toggles collapse.
- **Tool Tree View**: Filterable list of registered tools with category badges, icons, and keyboard activation (`Enter`).

### 4. Tabbed Workspace

The central editor region managing multi-tool lifecycle, isolated state buffers, and presentation splitters.

- **Multi-Instance Support**: Each tab has a distinct `tabId`. Focuses existing tab by default; explicit "Open in New Tab" / "Duplicate Tab" supported.
- **Hybrid State Architecture**:
  - `TabStateRegistryService` stores per-tab serializable input/output signals and configuration options.
  - A single active view host renders the active tool component.
  - Monaco editor text models and view states (cursor positions, scroll offsets, undo history) are retained in memory and attached/detached during tab activation for instantaneous switching.
- **Pinned Tabs**: Locked to the leading (left) edge with compact icon/title styling; protected from bulk-close operations (_Close Others_, _Close All_).
- **System View Tabs**: Built-in views (**Settings**, **About**, **Documentation**, **Keyboard Shortcuts**) open directly as first-class workspace tabs rather than modal popups.
- **Overflow Navigation**: Horizontal scroll strip with left/right fade cues and a right-aligned chevron dropdown menu listing all open tabs with quick filtering.

### 5. Auxiliary Panel

The bottom collapsible drawer for diagnostics, syntax errors, execution metrics, and logs.

- **Tabs**:
  - **Problems**: Live syntax validation errors from data parsers and transformers.
  - **Metrics**: Execution duration, input/output character counts, byte size, and memory usage.
  - **Output Log**: Chronological log of executed tool operations and imports/exports.
- **Splitter Mechanics**: Continuous vertical drag splitter with snap-to-collapse threshold (`< 80px`).

### 6. Status Bar

The persistent footer bar displaying contextual telemetry and quick settings:

- **Left Section**: Execution readiness indicator, active tool name, line and character counts.
- **Right Section**: Text encoding (`UTF-8`), offline readiness status indicator, active layout mode switcher.

### 7. Command Palette and Hotkey Registry

Modal quick-access interface providing keyboard-first operation across all features.

- **Catalog Model**:

  ```typescript
  export interface CommandDefinition {
    id: string;
    title: string;
    category: 'View' | 'Workspace' | 'Tools' | 'Settings' | 'Help';
    defaultHotkey?: string;
    scope: 'global' | 'workspace' | 'tool';
    toolId?: string;
    isEnabled?: () => boolean;
    handler: (context?: unknown) => void | Promise<void>;
  }
  ```

- **Modes**:
  - `>` (or `Mod+Shift+P`): **Commands Mode** (fuzzy search all application actions).
  - `(empty)` (or `Mod+P`): **Quick Open Tools Mode** (fuzzy search registered microtools by name, category, and tags).
  - `?`: **Keyboard Shortcuts Cheat Sheet**.
- **Search Scoring**: In-memory subsequence matching with word-boundary and acronym bonuses.
- **Hotkey Interception**: Window-level priority listener with `Mod` normalization (`Meta` on macOS, `Ctrl` on Windows/Linux).
- **Storage**: Keybinding customizations stored in `localStorage` under `microtools:keybindings` with conflict detection and granular reset.

## Responsive Adaptation Strategy

```mermaid
graph TD
    subgraph Breakpoints
        D["Desktop (>= 1024px)"]
        T["Tablet (768px - 1023px)"]
        M["Mobile (< 768px)"]
    end

    D --> D1["Full Docked Grid: Activity Bar + Side Bar + Side-by-Side Workspace + Auxiliary Panel"]
    T --> T1["Activity Bar persistent; Side Bar as overlay push drawer; Workspace Side-by-Side"]
    M --> M1["Activity Bar moves to bottom rail; Side Bar as slide-over drawer; Workspace Single Pane mode; Auxiliary as bottom sheet"]
```

## Verification & Implementation Roadmap

1. **Phase 1**: Shell Grid, Resizing Splitters & Theme Variables.
2. **Phase 2**: Action Catalog & Hotkey Registry Service with Command Palette modal.
3. **Phase 3**: Tabbed Workspace & `TabStateRegistryService` with Monaco model caching.
4. **Phase 4**: Menu Bar & System View Tabs (Settings, About, Docs).
5. **Phase 5**: Auxiliary Panel Diagnostics & Responsive Breakpoint Adapters.
