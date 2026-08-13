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

**Extension**:
A modular unit of capability registered to an individual microtool's internal registry (e.g. a specific data format parser or string transformer).
_Avoid_: Addon, sub-plugin, handler

**Layout Mode**:
The active presentation layout configured for viewing inputs and outputs across mobile or desktop viewports.
_Avoid_: View mode, screen state

### Viewports & Presentation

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
