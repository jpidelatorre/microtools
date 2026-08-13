# Microtools Platform Specification

**Microtools** is a mobile-first, privacy-focused, offline-capable PWA micro-utility suite and developer framework. Built with Angular 22, Signals, Monaco Editor, and an Angular Workspace architecture, Microtools provides developer utilities (text manipulation, web development, and media/file processing) with zero server latency and total local privacy.

---

## Vision and Core Principles

1. **Mobile-First UX**: Designed primarily for phone and tablet viewports, adapting seamlessly to desktop. Touch-friendly UI elements, collapsible pane tabs, bottom sheets, and responsive Monaco Editor fallbacks.

2. **Privacy-First (100% Client-Side)**: All text processing, binary transformations, and file conversions occur locally in the user's browser using Web APIs, HTML5 Canvas, WebAssembly, and Web Workers. No user data touches a remote server.

3. **Offline and PWA Ready**: Installable on iOS, Android, macOS, Windows, and Linux. Fully functional offline via Angular Service Workers and IndexedDB local caching.

4. **Developer-Centric Editing**: Deep integration with **Monaco Editor** for code/text inputs and outputs, complete with syntax highlighting, auto-formatting, diff viewers, and command palette (`Cmd+K`).

5. **Developer Plugin Architecture & Extensibility**: Standardized, modular plugin model where developers author tools that register metadata with `ToolRegistryService`. All default out-of-the-box features (such as JSON/YAML/TOML parsing or text transformers) are themselves implemented as built-in extensions registered at startup. Plugins self-encapsulate any required Web Workers or WebAssembly (WASM) for heavy background computation.

6. **Accessibility & Inclusion**: Built from the ground up to adhere to WCAG 2.1 AA and AAA guidelines. Complete keyboard navigation, explicit ARIA landmark & live region semantics, customizable themes (Dark, Light, High Contrast), and native reduced motion preference detection.

---

## Tech Stack Overview

- **Framework**: [Angular 22](https://angular.dev) (SSR, Signal Forms, Signals state primitives, Hydration)

- **Code Editor**: [Monaco Editor](https://microsoft.github.io/monaco-editor/) with web worker language services

- **Workspace Structure**: [Angular Workspace](https://angular.dev/tools/cli) for multi-project/library modular architecture (`angular.json`)

- **Code Generation / Tooling**: [Angular CLI MCP Server](https://angular.dev) (`.antigravity/mcp.json` running `npx -y @angular/cli mcp`) for AI-driven Angular code generation

- **Offline / PWA**: [Angular Service Worker](https://angular.dev/guides/service-worker) + [Dexie.js / IndexedDB](https://dexie.org)

- **Styling**: Vanilla CSS with modern CSS Custom Properties, Container Queries, Mobile-First Flex/Grid, Glassmorphic Dark UI

- **Assembly / Heavy Ops**: WebAssembly (WASM) & Web Workers for compute-intensive tasks (image transcoding, FFmpeg audio/video processing), managed internally by individual plugins.

- **Unit Testing**: [Vitest](https://vitest.dev) for high-performance Angular Signals unit testing, mock Web Workers, and v8 code coverage across Angular Workspace libraries.

- **E2E Testing**: [Playwright](https://playwright.dev) for cross-browser end-to-end testing (Chromium, Firefox, WebKit, Mobile Chrome, Mobile Safari), PWA offline state validation, and `@axe-core/playwright` accessibility audits.

---

## Documentation Index

Detailed specifications are split across dedicated documents in `.specs/`:

- **[Architecture & Mobile-First UX Spec](./02-architecture.md)**
  - Mobile-First design system, responsive pane layouts, Monaco Editor integration strategy, accessibility standards (ARIA, themes, reduced motion), and Angular Workspace structure.

- **[Plugin Architecture & Registry Spec](./03-plugin-architecture.md)**
  - Developer plugin definition, metadata registration with `ToolRegistryService`, and self-contained Web Worker/WASM integration patterns.

- **[Microtools Catalog Spec](./04-tool-catalog.md)**
  - Complete breakdown of built-in tools across Text Manipulation, Web Development, File Previewing, and File Conversion categories.

---

## Key Feature Areas

### 1. Mobile-First and Desktop Adaptive UI

- **Mobile Mode**: Dual layout options with quick toggle control:
  - **Single Pane Layout**: Displays a single active pane (`Input`, `Config`, `Output`, `History`) with navigation tabs for maximum editing real estate on small screens.
  - **Stacked Layout (Up/Down)**: Displays `Input` and `Output` panels simultaneously in a vertical split view (up/down) for live side-by-side editing and previewing without toggling tabs.

- **Tablet / Desktop Mode**: Side-by-side split screen with draggable resize handles, live auto-recalculation, and dual Monaco Editors.

- **Command Palette (`Cmd + K` / `Ctrl + K`)**: Instant search across all tools, recent history, favorites, and quick actions accessible via mobile header search button or shortcut.

### 2. Rich Input and Output System

- **Monaco Code Editor**: Full IDE-grade editing with line numbers, code folding, JSON/XML validation, diff viewing, and code completion.

- **Smart Components**: Drag-and-drop file dropzones, hex viewers, canvas previews, copy-to-clipboard buttons, and format stats (byte count, line count, execution time).

### 3. State and History Management

- **Local Persistence & User Settings**: Save recent inputs, tool history, pinned favorites, and comprehensive user preferences locally in IndexedDB (`Dexie.js`) and `localStorage`. Settings persist text area layout mode (`side-by-side` vs `top-bottom`), reduced motion preferences, Monaco-derived UI themes, Google Fonts UI typography, and Google Fonts monospaced editor typography.

- **Shareable Micro-URLs**: Compress tool inputs into URL hash payloads (using LZ-string compression) for instant, serverless sharing.

### 4. Accessibility and User Settings Customization

- **Universal Accessibility (a11y)**: Complete ARIA landmark roles (`tablist`, `tabpanel`, `toolbar`, `separator`), screen reader live announcements (`aria-live`), visible keyboard focus indicators, and full keyboard navigation.

- **Monaco-Derived UI Themes**: Inherits default light/dark theme from system preference (`prefers-color-scheme`) by default. Users can select any available Monaco theme (dynamically discovered via `monaco.editor.getEditors()[0]._themeService._knownThemes`), which extracts palette token colors and applies them across the entire application UI shell.

- **Reduced Motion Controls**: Respects system `prefers-reduced-motion: reduce` preference with an in-app override toggle to disable UI transitions and animations.

- **Google Fonts Typography Engine & Live Previews**: Configurable UI typography (font family, size, letter spacing) and monospaced Editor typography (font family, size, letter spacing) using Google Fonts, featuring live interactive preview widgets in the Settings panel.

### 5. Long-Running Operations and Notification System

- **Background Job Tracking & Controls**: Real-time progress monitoring for compute-intensive Web Worker and WASM operations with percentage completed (0%–100%), elapsed time, estimated time remaining (ETA), and interactive **Pause**, **Resume**, and **Cancel** controls.

- **Tool Context Restoration**: Clicking an in-app notification banner or toast instantly restores the corresponding tool's route, inputs, parameters, and task state.

- **Accessible Notification System**: Audio chime feedback (via Web Audio API), visual progress badges, subtle screen flash edge highlight, reduced motion overrides, and dynamic `aria-live` status announcements.

### 6. Advanced Tool Management

- **Favorites & Pinned Tools**: Star tools to save them as favorites and pin high-frequency tools directly to the top app header bar and mobile navigation for 1-tap access.

- **Multi-Attribute Search Indexing**: Fast client-side search across tool **name**, **description**, and **tags** (e.g. `json`, `jwt`, `color`, `wasm`, `mime`) in the Command Palette (`Cmd+K` / `Ctrl+K`) and catalog directory.

- **Per-Tool Local Settings**: Each tool maintains custom parameters (e.g. default indent size, regex flags, image compression quality, default format) persisted independently per tool ID in IndexedDB (`Dexie.js`).

### 7. Advanced Features: Command Palette and Shareable Micro-URLs

- **Command Palette (`Cmd + K` / `Ctrl + K`)**: IDE-grade modal search overlay providing instant keyboard access across all **Tools** (name, description, tags), **Favorites & Pinned**, **Recent History**, and **Quick Actions** (theme toggling, layout switching, clearing history, settings).

- **Shareable Micro-URLs**: Serverless input state sharing using **LZ-string** compression (`compressToEncodedURIComponent`). Compresses tool parameter state into URL hash anchors (`#?state=...`) for instant 1-click URL sharing and automatic client-side parameter hydration on page load with zero server latency or data tracking.
