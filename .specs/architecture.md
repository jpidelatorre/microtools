# Technical Architecture & System Design Specification

This document details the software architecture, mobile-first design system, Monaco Editor integration, plugin registration system, and Nx monorepo layout for **Microtools**.

---

## 📱 Mobile-First Design & Responsive Layout Strategy

Mobile devices account for a significant portion of developer on-the-go quick checks (e.g., verifying a JWT token, decoding base64, inspecting JSON, checking CSS flexbox). Microtools prioritizes a mobile-first user experience.

### 1. Viewport Adaptation Modes

```text
+------------------------------------+      +-------------------------------------------------+
| Mobile Viewport (<768px)           |      | Desktop Viewport (>=768px)                      |
+------------------------------------+      +-------------------------------------------------+
| [=] Microtools         [Search Q]  |      | [=] Microtools       [Search / Cmd+K] [Theme] |
+------------------------------------+      +-------------------------------------------------+
|  [ Input ]   Options   [ Output ]  |      | INPUT (Monaco)        | OUTPUT (Monaco/Visual)  |
+------------------------------------+      | --------------------- | ----------------------- |
|                                    |      | {                     | {                       |
| {                                  |      |   "user": "alex"      |   "user": "alex",       |
|   "user": "alex"                   |      | }                     |   "id": 1029            |
| }                                  |      |                       | }                       |
|                                    |      |                       |                         |
+------------------------------------+      +-------------------------------------------------+
| [Format JSON]          [Copy Out]  |      | Status: Valid JSON | 142 B | Exec: 1.2ms | [Copy] |
+------------------------------------+      +-------------------------------------------------+
```

#### A. Mobile Viewport Layout (<768px)
- **Single Pane Navigation**: Only one pane is visible at a time (`Input`, `Config`, or `Output`). Users toggle via an accessible top segmented control tab bar or bottom navigation bar.
- **Auto-Switch to Output**: When an action is executed (or auto-recalculated), a subtle notification badge appears on the `Output` tab, with optional auto-switch if triggered manually.
- **Touch Targets**: All buttons, select inputs, and interactive controls have a minimum touch target size of `44px x 44px`.
- **Bottom Action Drawer**: Secondary configurations (e.g., indent size, regex flags, encoding options) slide up as native-feeling bottom sheets.

#### B. Desktop Viewport Layout (>=768px)
- **Side-by-Side Split View**: Input on the left, Output on the right, separated by a draggable splitter handle.
- **Dual Monaco Editors**: Live synchronized view with side-by-side diffing or dual-pane code formatting.
- **Floating Toolbar**: Quick actions (Copy, Download, Clear, Swap Input/Output, Share URL) anchored at the top right of each pane.

---

## 💻 Monaco Editor Integration Strategy

Monaco Editor provides IDE-grade text editing, syntax highlighting, line numbers, error diagnostics, and side-by-side diff viewers.

### 1. Angular Component Wrappers
Microtools creates two core UI components in `libs/ui`:
- `<microtools-monaco-editor>`: Standard single-editor component supporting `text`, `json`, `yaml`, `javascript`, `typescript`, `html`, `css`, `sql`, `markdown`, etc.
- `<microtools-monaco-diff>`: Dual-pane comparison editor for showing string/code differences.

### 2. Viewport-Adaptive Monaco Configuration

Monaco Editor can be resource-heavy on mobile devices. Microtools dynamically adjusts editor options based on screen size and hardware capabilities:

```typescript
export function getMonacoConfig(isMobile: boolean, language: string) {
  return {
    language,
    theme: 'vs-dark',
    automaticLayout: true,
    fontSize: isMobile ? 13 : 14,
    lineNumbers: isMobile ? 'on' : 'on',
    minimap: { enabled: !isMobile }, // Disable minimap on mobile to save screen real estate
    folding: !isMobile,              // Disable code folding handles on small touch screens
    glyphMargin: !isMobile,          // Hide left margin on mobile
    scrollBeyondLastLine: false,
    wordWrap: 'on',
    scrollbar: {
      verticalScrollbarSize: isMobile ? 6 : 10,
      horizontalScrollbarSize: isMobile ? 6 : 10,
    },
    quickSuggestions: !isMobile,     // Disable popover suggestions on mobile soft keyboards
    contextmenu: !isMobile,          // Use custom native long-press context menu on mobile
  };
}
```

### 3. Web Worker Lazy-Loading
Monaco's language services (JSON worker, HTML worker, TS worker) are loaded asynchronously via Web Workers from local asset bundles, ensuring the main application bundle remains lightweight and loads instantly under Service Worker caching.

---

## ⚡ Angular 22 & Reactive State Architecture

Microtools leverages Angular 22's **Signals**, **Signal Forms**, and **Resource API** for fine-grained reactivity without Zone.js overhead.

### 1. Dataflow Diagram

```text
+------------------+     Signals      +----------------------+
| User Input /     | ---------------> | Tool Controller      |
| Monaco Editor    |                  | (Signal Forms)       |
+------------------+                  +----------------------+
                                                 |
                                                 v
                                      +----------------------+
                                      | Debounced Compute    |
                                      | (rxResource / Signal)|
                                      +----------------------+
                                                 |
                                                 v
                                      +----------------------+
                                      | Plugin.execute()     |
                                      +----------------------+
                                           /            \
                               (Light Tool)              (Heavy Compute / WASM)
                                   /                          \
                        Main Thread Execution           Plugin-Owned Web Worker
                                   \                          /
                                    v                        v
+------------------+     Signals      +----------------------+
| Monaco Output /  | <--------------- | Read-only Output     |
| Visual Preview   |                  | Signal               |
+------------------+                  +----------------------+
```

### 2. Plugin Registration & Execution Model
- **Registration**: All tools are written by developers and register their metadata (`MicrotoolDefinition`) with the central `ToolRegistryService`.
- **Worker Encapsulation**: Web Workers are used strictly for heavy compute operations and WebAssembly (WASM). Each plugin handles its own Web Worker instantiation, communication, and termination internally.

---

## 🏗️ Nx Monorepo Architecture

Microtools uses an **Nx Monorepo** structure to separate framework infrastructure, shared UI elements, plugin SDKs, and modular developer tool suites.

```text
microtools/
├── .specs/                          # Project specifications & architecture blueprints
│   ├── idea.md                      # Master spec & vision
│   ├── architecture.md              # Technical architecture & UI layout spec
│   ├── plugin-architecture.md       # Plugin SDK, ToolRegistry, and Web Worker spec
│   └── tool-catalog.md              # Built-in tools catalog spec
├── apps/
│   └── web-app/                     # Main Angular 22 App (PWA, Shell, Command Palette, Router)
│       ├── src/
│       │   ├── app/
│       │   │   ├── components/      # Header, Mobile Navigation, Command Palette Modal
│       │   │   ├── pages/           # Tool Detail Page, Category List, Settings
│       │   │   └── app.routes.ts
│       │   └── assets/              # Monaco worker scripts, PWA icons, manifest
├── libs/
│   ├── core/                        # Core Engine & Infrastructure Services
│   │   ├── registry/                # ToolRegistryService (metadata registration & lookup)
│   │   ├── storage/                 # IndexedDB / Dexie.js Persistence Service
│   │   └── router/                  # URL Hash State Compressor (LZ-string)
│   ├── ui/                          # Shared UI Component Library
│   │   ├── monaco-editor/           # Monaco Editor & Diff wrappers
│   │   ├── file-dropzone/           # Drag-and-drop file upload with mobile fallback
│   │   ├── hex-viewer/              # Byte-by-byte visual hex inspector
│   │   ├── bottom-sheet/            # Mobile responsive drawer component
│   │   └── copy-button/             # Clipboard button with toast feedback
│   ├── plugin-sdk/                  # Plugin Developer SDK
│   │   ├── interfaces/              # MicrotoolDefinition, Input/Output params, Context
│   │   └── helpers/                 # Worker bridge helpers & transferable utilities
│   └── tools/                       # Developer Tool Libraries
│       ├── text/                    # JSON Studio, Regex, Base64/JWT, Case Transformer, Diff
│       ├── web/                     # Flex/Grid Generator, SVG Optimizer (Worker), Color, Cron
│       ├── preview/                 # EXIF Inspector (Worker), Audio Waveform (Worker), Hex
│       └── conversion/              # Image Transcoder (WASM Worker), Markdown -> HTML, CSV <-> JSON
```
