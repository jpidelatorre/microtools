# Technical Architecture & System Design Specification

This document details the software architecture, mobile-first design system, Monaco Editor integration, plugin registration system, and Nx monorepo layout for **Microtools**.

---

## Mobile-First Design and Responsive Layout Strategy

Mobile devices account for a significant portion of developer on-the-go quick checks (e.g., verifying a JWT token, decoding base64, inspecting JSON, checking CSS flexbox). Microtools prioritizes a mobile-first user experience.

### 1. Viewport Adaptation Modes

```mermaid
flowchart TD
    subgraph Mobile["Mobile Viewport (<768px)"]
        MHeader["Header: Menu & Layout Switch"]
        MSwitch{"Mobile Mode"}
        
        subgraph SingleMode["Single Pane Mode"]
            STabs["Tab Bar: Input | Options | Output"]
            SPane["Active Single Pane View"]
            STabs --> SPane
        end

        subgraph StackedMode["Stacked (Up/Down) Mode"]
            TopPane["Input Panel (Top)"]
            BottomPane["Output Panel (Bottom)"]
            TopPane --- BottomPane
        end

        MAction["Bottom Action Drawer"]

        MHeader --> MSwitch
        MSwitch -->|Single| SingleMode
        MSwitch -->|Stacked| StackedMode
        SingleMode --> MAction
        StackedMode --> MAction
    end

    subgraph Desktop["Desktop Viewport (>=768px)"]
        DHeader["Header: Logo, Search (Cmd+K), Theme"]
        DSplit["Side-by-Side Split View"]
        DInput["Monaco Input Pane"]
        DOutput["Monaco/Visual Output Pane"]
        DStatus["Status Bar: Length, Valid status, Copy"]
        DHeader --> DSplit
        DSplit --> DInput
        DSplit --> DOutput
        DSplit --> DStatus
    end
```

#### A. Mobile Viewport Layout (<768px)

- **Layout Toggle Switch**: Users can toggle between **Single Pane Mode** and **Stacked (Up/Down) Mode** via a prominent layout mode icon button in the header toolbar or tab bar. User preference persists in local storage.

- **Single Pane Navigation**: Maximize editing area on small screens. Only one pane is visible at a time (`Input`, `Config`, or `Output`), toggled via an accessible top segmented control tab bar or bottom navigation bar.

- **Stacked (Up/Down) Layout**: Displays `Input` (top) and `Output` (bottom) panels simultaneously in a vertical split view. Ideal for real-time text transformations or code formatting where live visual feedback is needed while typing. A subtle horizontal splitter handle allows adjusting vertical proportions.

- **Auto-Switch & Badging**: In Single Pane Mode, when an action is executed (or auto-recalculated), a subtle notification badge appears on the `Output` tab, with optional auto-switch if triggered manually. In Stacked Mode, the output panel updates live in real time.

- **Touch Targets**: All buttons, select inputs, and interactive controls have a minimum touch target size of `44px x 44px`.

- **Bottom Action Drawer**: Secondary configurations (e.g., indent size, regex flags, encoding options) slide up as native-feeling bottom sheets.

#### B. Desktop Viewport Layout (>=768px)

- **Side-by-Side Split View**: Input on the left, Output on the right, separated by a draggable splitter handle.

- **Dual Monaco Editors**: Live synchronized view with side-by-side diffing or dual-pane code formatting.

- **Floating Toolbar**: Quick actions (Copy, Download, Clear, Swap Input/Output, Share URL) anchored at the top right of each pane.

---

## Monaco Editor Integration Strategy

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

## Angular 22 and Reactive State Architecture

Microtools leverages Angular 22's **Signals**, **Signal Forms**, and **Resource API** for fine-grained reactivity without Zone.js overhead.

### 1. Dataflow Diagram

```mermaid
flowchart TD
    A["User Input / Monaco Editor"] -->|Signals| B["Tool Controller (Signal Forms)"]
    B --> C["Debounced Compute (rxResource / Signal)"]
    C --> D["Plugin.execute()"]
    
    D -->|Light Tool| E["Main Thread Execution"]
    D -->|Heavy Compute / WASM| F["Plugin-Owned Web Worker"]
    
    E -->|Signals| G["Read-only Output Signal"]
    F -->|Signals| G
    G --> H["Monaco Output / Visual Preview"]
```

### 2. Signal-Based Tool Controller Example

```typescript
@Component({
  selector: 'microtools-json-formatter',
  standalone: true,
  imports: [MonacoEditorComponent, SignalFormsModule],
  template: `
    <div class="tool-container">
      <microtools-monaco-editor
        [value]="inputCode()"
        (valueChange)="inputCode.set($event)"
        language="json" />

      <microtools-monaco-editor
        [value]="outputResult().data"
        [readOnly]="true"
        language="json" />
    </div>
  `
})
export class JsonFormatterComponent {
  // Input Signal
  readonly inputCode = signal<string>('{"name":"Microtools"}');
  readonly indentSize = signal<number>(2);

  // Debounced execution via Angular resource/computed
  readonly outputResult = computed(() => {
    try {
      const parsed = JSON.parse(this.inputCode());
      return { data: JSON.stringify(parsed, null, this.indentSize()), error: null };
    } catch (err: any) {
      return { data: '', error: err.message };
    }
  });
}
```

### 3. Plugin Registration and Execution Model

- **Registration**: All tools are written by developers and register their metadata (`MicrotoolDefinition`) with the central `ToolRegistryService`.

- **Worker Encapsulation**: Web Workers are used strictly for heavy compute operations and WebAssembly (WASM). Each plugin handles its own Web Worker instantiation, communication, and termination internally.

---

## Accessibility, Themes, and Motion Architecture

Microtools implements a comprehensive accessibility (a11y) architecture compliant with **WCAG 2.1 AA** (default & dark modes) and **WCAG 2.1 AAA** (high contrast modes).

### 1. ARIA Semantics and Screen Reader Architecture

- **Landmark Semantics**: HTML5 structural elements (`<header>`, `<nav>`, `<main>`, `<footer>`) augmented with explicit ARIA roles:
  - `role="tablist"` for single-pane navigation and bottom mobile tab bars.
  - `role="tab"` with dynamic `aria-selected="true|false"` and `aria-controls="pane-id"`.
  - `role="tabpanel"` for individual editor and control panels with matching `id` and `aria-labelledby`.
  - `role="toolbar"` with `aria-label="Editor actions"` for action bars (Copy, Swap, Download).
  - `role="separator"` with `aria-orientation="vertical|horizontal"` and `aria-valuenow` for draggable splitters.

- **Live Announcement Regions (`aria-live`)**:
  - `aria-live="polite"` status region for silent output recalculations, character counts, and validation states.
  - `aria-live="assertive"` alert region for error diagnostics and clipboard toast feedback.

- **Keyboard Focus Management**:
  - Logical focus sequence across all interactive controls with high-visibility outline focus rings (`:focus-visible`).
  - Keybinding access (`Cmd+K` / `Ctrl+K` for command palette, `Escape` to dismiss drawers/modals, Arrow keys for tab navigation).

### 2. Color System and Theme Customization

Microtools utilizes a CSS Custom Property token design system with automatic OS preference detection (`prefers-color-scheme`, `prefers-contrast`):

- **Supported Themes**:
  - `dark` (Default): Modern glassmorphic dark interface with 4.5:1 minimum contrast ratio.
  - `light`: Clean light mode for bright ambient environments (4.5:1 minimum contrast ratio).
  - `high-contrast-dark`: Black background (`#000000`), high-intensity text colors, 7:1 (AAA) contrast ratio.
  - `high-contrast-light`: Crisp white background (`#ffffff`), pure black text (`#000000`), 7:1 (AAA) contrast ratio.

- **Monaco Editor Theme Alignment**: Monaco Editor instances dynamically switch theme presets matching the app theme:
  - App `dark` -> Monaco `vs-dark`
  - App `light` -> Monaco `vs`
  - App `high-contrast-dark` -> Monaco `hc-black`
  - App `high-contrast-light` -> Monaco `hc-light`

### 3. Motion Accessibility and Reduced Motion Preference

- **Native System Preference (`prefers-reduced-motion`)**: When `@media (prefers-reduced-motion: reduce)` is detected, CSS transitions, modal slide-in keyframes, and bottom sheet drawer animations are disabled (`animation-duration: 0.01ms !important`, `transition-duration: 0.01ms !important`).

- **In-App Reduced Motion Toggle**: An accessible user preference setting in the app settings panel allows manually enforcing reduced motion regardless of OS-level settings.

---

## Nx Monorepo Architecture

Microtools uses an **Nx Monorepo** structure to separate framework infrastructure, shared UI elements, plugin SDKs, and modular developer tool suites.

```text
microtools/
├── .specs/                          # Project specifications & architecture blueprints
│   ├── 01-overview.md               # Master spec & vision
│   ├── 02-architecture.md           # Technical architecture & UI layout spec
│   ├── 03-plugin-architecture.md    # Plugin SDK, ToolRegistry, and Web Worker spec
│   └── 04-tool-catalog.md           # Built-in tools catalog spec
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
│   ├── plugin-sdk/                  # Plugin Developer SDK & Extensibility Framework
│   │   ├── interfaces/              # MicrotoolDefinition, Input/Output params, Context
│   │   ├── extensions/              # Tool extension registries (StringTransformer, DataFormat, Markdown, TokenDecoder)
│   │   └── helpers/                 # Worker bridge helpers & transferable utilities
│   └── tools/                       # Developer Tool Libraries
│       ├── text/                    # Data Format Studio, Markdown Studio/Exporter, Text Transformer/Decoder, Regex, Diff
│       ├── web/                     # Flex/Grid Generator, SVG Optimizer (Worker), Color Palette, Cron, HTTP Lookup
│       └── media/                   # Image Studio (EXIF+WASM Transcoder), Audio Waveform, PDF Studio, Binary Hex Studio
```
