# Microtools Domain Model

Microtools is a mobile-first, privacy-focused, offline-first client-side utility suite and developer framework where all data transformations occur strictly on-device.

## Language

### Core Architecture

**Microtool**:
A self-contained developer utility that accepts inputs and produces outputs locally without server communication.
_Avoid_: Plugin app, widget, script

**Tool Registry**:
The central directory that manages tool discovery, categorization, search indexing, and lifecycle.
_Avoid_: App store, service locator, tool manager

**Action Catalog**:
The declarative registry of all executable commands, categories, scopes, and default keybindings across the application.
_Avoid_: Command list, action table

**Hotkey Registry**:
The central service that manages keyboard shortcut bindings, modifier normalization (Meta/Ctrl), priority key interception, and user customization overrides.
_Avoid_: Key mapper, shortcut manager

**Extension**:
A modular unit of capability registered to an individual microtool's internal registry (e.g. a specific data format parser or string transformer).
_Avoid_: Addon, sub-plugin, handler

**Layout Mode**:
The active presentation layout configured for viewing inputs and outputs across mobile or desktop viewports.
_Avoid_: View mode, screen state

**Workspace Session**:
The coordinated lifecycle of open Workspace Tabs, Tab State Registry entries, active Microtool state, and Local State persistence across startup, switching, and sharing.
_Avoid_: App state, tab controller

### Viewports & Presentation

**Menu Bar**:
The top-level application menu providing access to global commands, view switches, and future site sections (File, Edit, View, Tools, Help, About).
_Avoid_: Nav bar, app header

**Activity Bar**:
The slim vertical icon rail positioned on the outer edge for switching between primary side bar views.
_Avoid_: Side toolbar, icon strip

**Primary Side Bar**:
The collapsible container housing tool discovery (Tool Explorer), execution history, pinned favorites, and workspace settings.
_Avoid_: Drawer, left sidebar, tool menu

**Tabbed Workspace**:
The central editor region managing concurrently opened microtools in persistent tabs with independent session states.
_Avoid_: Tab bar, multi-window

**Workspace Tab**:
An individual active editor instance within the Tabbed Workspace with isolated state, input/output buffers, and layout options.
_Avoid_: Window, document, sub-tab

**Pinned Tab**:
A persistent, condensed workspace tab fixed to the leading edge of the tab strip and immune to bulk-close actions.
_Avoid_: Locked tab, sticky tab

**Tab State Registry**:
The centralized service managing serialized state snapshots, Monaco text models, and view states across all open tabs.
_Avoid_: Tab manager, session cache

**System View Tab**:
A specialized workspace tab hosting built-in application views (e.g. Settings, About, Documentation, Keyboard Shortcuts) directly within the Tabbed Workspace.
_Avoid_: System modal, config popup

**Auxiliary Panel**:
The bottom collapsible drawer displaying diagnostics, syntax errors, and execution metrics.
_Avoid_: Console, bottom drawer, error log

**Status Bar**:
The persistent footer bar displaying active tool indicators, encoding/format metadata, text metrics, and network state.
_Avoid_: Footer, info bar

**Command Palette**:
A modal quick-access interface triggered via keyboard shortcut for fuzzy search and command execution.
_Avoid_: Search popup, spotlight, quick search

**Single Pane Mode**:
A mobile layout displaying one panel at a time with tab navigation to maximize usable screen area.
_Avoid_: Tabbed view, focus mode

**Stacked Mode**:
A mobile layout displaying input and output panels simultaneously in a vertical split view.
_Avoid_: Vertical split, dual pane

**Side-by-Side Mode**:
A desktop and tablet layout displaying input and output panels horizontally separated by an adjustable splitter.
_Avoid_: Horizontal split, desktop view

### Storage & Sharing

**Micro-URL**:
A compressed URL hash payload encapsulating tool input state for instant, serverless sharing between users.
_Avoid_: Deep link, permalink, share link

**Local State**:
User preferences, tool execution history, pinned favorites, and custom configurations persisted strictly within browser storage.
_Avoid_: Cache, session data
