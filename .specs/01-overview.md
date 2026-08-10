# Microtools Platform Specification

**Microtools** is a mobile-first, privacy-focused, offline-capable PWA micro-utility suite and developer framework. Built with Angular 22, Signals, Monaco Editor, and an Nx monorepo architecture, Microtools provides developer utilities (text manipulation, web development, and media/file processing) with zero server latency and total local privacy.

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

- **Monorepo**: [Nx Monorepo](https://nx.dev) for modular library architecture

- **Offline / PWA**: [Angular Service Worker](https://angular.dev/guides/service-worker) + [Dexie.js / IndexedDB](https://dexie.org)

- **Styling**: Vanilla CSS with modern CSS Custom Properties, Container Queries, Mobile-First Flex/Grid, Glassmorphic Dark UI

- **Assembly / Heavy Ops**: WebAssembly (WASM) & Web Workers for compute-intensive tasks (image transcoding, FFmpeg audio/video processing), managed internally by individual plugins.

---

## Documentation Index

Detailed specifications are split across dedicated documents in `.specs/`:

- **[Architecture & Mobile-First UX Spec](file:///home/jp/projects/microtools/.specs/02-architecture.md)**
  - Mobile-First design system, responsive pane layouts, Monaco Editor integration strategy, accessibility standards (ARIA, themes, reduced motion), and Nx monorepo structure.

- **[Plugin Architecture & Registry Spec](file:///home/jp/projects/microtools/.specs/03-plugin-architecture.md)**
  - Developer plugin definition, metadata registration with `ToolRegistryService`, and self-contained Web Worker/WASM integration patterns.

- **[Microtools Catalog Spec](file:///home/jp/projects/microtools/.specs/04-tool-catalog.md)**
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

- **Local Persistence**: Save recent inputs, user preferences, and pin favorite tools locally in IndexedDB.

- **Shareable Micro-URLs**: Compress tool inputs into URL hash payloads (using LZ-string compression) for instant, serverless sharing.

### 4. Accessibility and Theme Customization

- **Universal Accessibility (a11y)**: Complete ARIA landmark roles (`tablist`, `tabpanel`, `toolbar`, `separator`), screen reader live announcements (`aria-live`), visible keyboard focus indicators, and full keyboard navigation.

- **Theme & High Contrast Options**: Native Dark Mode, Light Mode, and WCAG AAA compliant High Contrast mode support with automatic OS scheme detection (`prefers-color-scheme`, `prefers-contrast`).

- **Reduced Motion Support**: Respects system `prefers-reduced-motion: reduce` preference and provides an in-app toggle to disable all non-essential UI transitions and animations.
