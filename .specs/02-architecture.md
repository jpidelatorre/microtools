# Technical Architecture & System Design Specification

This document details the software architecture, mobile-first design system, Monaco Editor integration, plugin registration system, and Nx monorepo layout for **Microtools**.

---

## Mobile-First Design and Responsive Layout Strategy

Mobile devices account for a significant portion of developer on-the-go quick checks (e.g., verifying a JWT token, decoding base64, inspecting JSON, checking CSS flexbox). Microtools prioritizes a mobile-first user experience.

### 1. Viewport Adaptation Modes

```mermaid
flowchart LR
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

## User Settings, Typography, and Theme System Architecture

Microtools provides a comprehensive, centralized settings engine (`UserSettingsService`) supporting local state persistence, user layout modes, motion preferences, dynamic Monaco-derived themes, and customizable Google Fonts typography with live previews.

### 1. ARIA Semantics and Accessibility Standards

Microtools adheres to **WCAG 2.1 AA** (default & dark modes) and **WCAG 2.1 AAA** (high contrast modes):

- **Landmark Semantics**: HTML5 structural elements (`<header>`, `<nav>`, `<main>`, `<footer>`) augmented with explicit ARIA roles:
  - `role="tablist"` for single-pane navigation and bottom mobile tab bars.
  - `role="tab"` with dynamic `aria-selected="true|false"` and `aria-controls="pane-id"`.
  - `role="tabpanel"` for individual editor and control panels with matching `id` and `aria-labelledby`.
  - `role="toolbar"` with `aria-label="Editor actions"` for action bars (Copy, Swap, Download).
  - `role="separator"` with `aria-orientation="vertical|horizontal"` and `aria-valuenow` for draggable splitters.

- **Live Announcement Regions (`aria-live`)**:
  - `aria-live="polite"` status region for silent output recalculations, character counts, and validation states.
  - `aria-live="assertive"` alert region for error diagnostics and clipboard toast feedback.

- **Keyboard Focus Management**: Logical focus sequence across all interactive controls with high-visibility outline focus rings (`:focus-visible`) and keybindings (`Cmd+K` / `Ctrl+K`, `Escape`, Arrow keys).

### 2. Settings Data Model and Local Persistence

Settings are automatically saved to IndexedDB (`Dexie.js`) / `localStorage` and loaded reactively via Angular 22 Signals:

```typescript
export interface UserSettings {
  // Panel Layout Mode
  layoutMode: 'side-by-side' | 'top-bottom';

  // Accessibility & Motion
  reducedMotion: 'system' | 'enabled' | 'disabled';

  // Monaco-Derived Theme Selection
  themeMode: 'system' | string; // 'system' inherits system prefers-color-scheme; or explicit Monaco theme name

  // UI Typography (Google Fonts)
  uiFont: {
    family: string;        // e.g. 'Inter', 'Roboto', 'Outfit'
    size: number;          // Font size in px (12px - 20px)
    letterSpacing: string; // Letter spacing e.g. '0px', '0.5px', '1px'
  };

  // Monaco Editor Typography (Google Fonts Monospaced by default)
  editorFont: {
    family: string;        // Monospaced font e.g. 'Fira Code', 'JetBrains Mono'
    size: number;          // Font size in px (10px - 24px)
    letterSpacing: string; // Letter spacing e.g. '0px', '0.5px'
  };
}
```

### 3. Monaco Theme Discovery and Global UI Theme Engine

- **System Theme Inheritance**: By default (`themeMode === 'system'`), the application automatically detects system light/dark preference via `@media (prefers-color-scheme)` and matches the corresponding default theme (`vs-dark` or `vs`).

- **Dynamic Monaco Theme Inspection**: Available themes are discovered dynamically at runtime via Monaco Editor's theme registry Map (`monaco.editor.getEditors()[0]._themeService._knownThemes`). All registered built-in and extension themes (`vs-dark`, `vs`, `hc-black`, `hc-light`, `dracula`, `monokai`, `github-dark`, `solarized`, etc.) are exposed as selectable options in the Settings UI.

- **Global Shell Styling Engine**: When a theme is selected, `ThemeService` extracts palette token colors (background, surface, foreground/text, border, accent, selection) directly from the Monaco theme definition and injects them into root CSS Custom Properties (`--bg-primary`, `--bg-surface`, `--text-primary`, `--border-color`, `--accent-color`), ensuring the **entire application UI shell** stays perfectly unified with the active Monaco editor theme.

### 4. Google Fonts Integration and Typography Engine

- **Google Fonts Loading Service (`GoogleFontsService`)**: Dynamically injects Google Web Fonts stylesheets (`https://fonts.googleapis.com/css2?...`) for chosen UI and Editor fonts.

- **UI Font Application**: UI font properties are applied globally to the application container via CSS Custom Properties:

```css
:root {
  --font-family-ui: 'Inter', sans-serif;
  --font-size-ui: 14px;
  --letter-spacing-ui: 0px;
}
```

- **Monaco Editor Font Binding**: Editor typography settings map directly to Monaco Editor initialization parameters:

```typescript
{
  fontFamily: userSettings.editorFont.family,
  fontSize: userSettings.editorFont.size,
  letterSpacing: parseFloat(userSettings.editorFont.letterSpacing)
}
```

### 5. Interactive Settings Panel and Live Previews

The Settings page (`/settings`) provides real-time controls with instant visual feedback:

- **Layout Selector**: Visual radio toggle between `Side-by-Side` (left/right split) and `Top-Bottom` (stacked vertical split) layouts.

- **Theme & Motion Selectors**: Dropdown for Monaco-derived themes (with `System Default` option) and `Reduced Motion` toggle.

- **UI Font Control Block**: Dropdown selector for Google Fonts, font size slider (`12px` - `20px`), letter spacing control, and a **Live UI Preview Card** displaying dynamic headings, paragraph text, and action buttons formatted with current UI font settings.

- **Editor Font Control Block**: Dropdown selector for Google Fonts monospaced fonts by default (e.g. `Fira Code`, `JetBrains Mono`, `Roboto Mono`, `Source Code Pro`), font size slider (`10px` - `24px`), letter spacing control, and a **Live Monaco Code Preview Widget** rendering a live code snippet with line numbers and syntax highlighting.

---

## Long-Running Operation Notifications and Progress Architecture

Microtools implements a centralized background task management and accessible notification system (`OperationTrackerService` & `NotificationService`) for compute-intensive Web Worker and WebAssembly (WASM) operations (e.g., heavy image transcoding, SVGO optimization, PDF page rendering, large file conversions).

### 1. Operation Tracking Data Model and State Machine

Background jobs are assigned a unique task tracking token (`OperationProgress`) managed reactively via Angular 22 Signals:

```typescript
export type OperationStatus = 'queued' | 'running' | 'paused' | 'completed' | 'cancelled' | 'failed';

export interface OperationProgress {
  id: string;                      // Unique operation GUID
  toolId: string;                  // Associated tool ID (e.g. 'media-image-studio')
  toolTitle: string;               // Tool human-readable name
  toolRoute: string;               // Navigation route with query params
  taskName: string;                // Active task description (e.g. 'Transcoding AVIF to WebP')
  status: OperationStatus;         // Current execution state
  progressPercent: number;        // Completion percentage (0 to 100)
  startTime: number;               // Timestamp when job started (ms)
  elapsedTimeMs: number;          // Total elapsed time (ms)
  estimatedRemainingMs: number;    // Estimated time remaining (ETA in ms)
  resultData?: any;               // Task output data payload
  error?: string;                 // Error message if status === 'failed'
}
```

### 2. Interactive Job Controls and Context Restoration

- **Pause & Resume Controls**: Users can pause background Web Worker tasks via `pause()` or resume them via `resume()`. When paused, the worker preserves its internal state without dropping compute progress.
- **Cancel Control**: Users can invoke `cancel()` to terminate a running or paused Web Worker instance immediately, freeing memory and compute threads.
- **Click-to-Resume Tool Context**: Clicking an in-app notification banner, header progress drawer, or floating notification toast triggers `OperationTrackerService.restoreToolState(operation)`. The router navigates to the associated `toolRoute`, restoring the user's input parameter state, active tab, and computation results.

### 3. Accessible Notification System (`NotificationService`)

Microtools provides a multi-sensory notification system adhering to WCAG 2.1 AA/AAA standards:

- **Audio Chime (Web Audio API)**: Synthesizes a subtle, non-intrusive harmonic audio chime upon task completion or failure. Volume and sound effects can be muted or customized in app settings.
- **Visual Status Badges**: Displays floating progress notifications, header job counters, and status badges with color-coded states (running = blue, paused = amber, completed = green, error = red).
- **Subtle Screen Flash**: Triggers an accessible edge highlight ring glow around the active viewport container upon job completion.
- **Reduced Motion Support**: When `@media (prefers-reduced-motion: reduce)` or the in-app reduced motion setting is active, the screen flash animation and smooth progress bar transitions are automatically disabled (`animation: none !important`, `transition: none !important`).
- **Dynamic ARIA Live Announcements**:
  - `aria-live="polite"` status region announces major progress milestones (25%, 50%, 75%, 100%) without interrupting active screen reader focus.
  - `aria-live="assertive"` alert region immediately announces job completion, cancellation, and execution errors.

---

## Advanced Tool Management and Storage Architecture

Microtools implements an advanced tool organization, multi-attribute search, and per-tool local settings system (`ToolFavoritesService`, `ToolRegistryService`, & `PerToolSettingsService`) backed by IndexedDB (`Dexie.js`).

### 1. IndexedDB Database Schema (`libs/core/storage`)

IndexedDB handles persistent local state for tool management:

```typescript
// Dexie.js Schema Definition
export class MicrotoolsDatabase extends Dexie {
  toolFavorites!: Table<{ toolId: string; favoritedAt: number }>;
  toolPins!: Table<{ toolId: string; pinnedAt: number; order: number }>;
  toolSettings!: Table<{ toolId: string; settings: Record<string, any>; updatedAt: number }>;

  constructor() {
    super('MicrotoolsDatabase');
    this.version(1).stores({
      toolFavorites: '&toolId, favoritedAt',
      toolPins: '&toolId, order, pinnedAt',
      toolSettings: '&toolId, updatedAt'
    });
  }
}
```

### 2. Favorites and Pinned Tools Engine (`ToolFavoritesService`)

- **Favorites Management**: Users can star/unstar any tool. Starred tools appear at the top of category pages, in the Command Palette (`Cmd+K`) "Favorites" section, and in home dashboard quick links.
- **Pinned Tools Header Bar**: Users can pin/unpin high-frequency tools (e.g., JSON Formatter, Base64 Decoder, Color Lab). Pinned tools display as quick-access icon shortcuts directly in the main header navigation bar and mobile bottom navigation drawer.
- **Reactivity via Signals**: `ToolFavoritesService` exposes `favoriteIds = signal<Set<string>>()` and `pinnedTools = signal<MicrotoolDefinition[]>()` updated instantly upon user interaction.

### 3. Multi-Attribute Search Indexing Engine (`ToolRegistryService`)

- **Indexed Metadata Attributes**: Every tool registers structured search attributes:
  - `name`: Human-readable title (e.g., `"Text Transformer and Decoder Studio"`).
  - `description`: Detailed feature description.
  - `tags`: Array of search keywords (e.g., `['jwt', 'base64', 'url', 'hex', 'decode', 'token', 'saml']`).
- **Search & Filter Algorithm**: Supports multi-term fuzzy matching against `name`, `description`, and `tags`. Typing "jwt" matches `text-transformer-studio` via tags even if "jwt" is not in the primary title. Results rank exact name matches first, tag matches second, and description matches third.

### 4. Per-Tool Settings Engine (`PerToolSettingsService`)

- **Independent Tool Preferences**: Tools can save custom default parameters (e.g., `indentSize: 4` for JSON Formatter, `gfm: true` for Markdown, `format: 'webp'` for Image Studio, `flags: 'gim'` for Regex).
- **Automatic Context Load & Signal Forms Integration**: When navigating to a tool route, `PerToolSettingsService.getSettings(toolId)` reactively populates the tool's parameter Signal Form.
- **Toolbar Controls**: Each tool toolbar features a "Save Defaults" button and "Reset to Global Defaults" action.

---

## Advanced Features Architecture: Command Palette and Shareable Micro-URLs

Microtools provides high-efficiency developer workflows via an IDE-grade Command Palette (`Cmd+K` / `Ctrl+K`) and 100% client-side shareable Micro-URLs.

### 1. Command Palette Architecture (`CommandPaletteComponent` & `CommandPaletteService`)

- **Keybinding & Global Listener**: `CommandPaletteService` binds `@HostListener('window:keydown')` to capture `Cmd+K` (macOS) and `Ctrl+K` (Windows/Linux) globally. `Escape` dismisses the overlay.
- **Categorized Provider Indexing**: Organizes query results across 4 distinct provider categories:
  1. **Tools**: Matches registered tools by name, description, and tags via `ToolRegistryService`.
  2. **Favorites & Pinned**: Quick filter section returning starred (`toolFavorites`) and pinned (`toolPins`) tools.
  3. **Recent History**: Last used tools with stored input snippets and execution timestamps.
  4. **Quick Actions**: System commands (Toggle Dark/Light/High-Contrast Theme, Toggle Layout Mode, Toggle Reduced Motion, Clear Local History, Open Settings, Copy Share URL).
- **Accessibility & Focus Management**: Implements `role="dialog"`, `aria-expanded`, auto-focused input field, arrow-key list navigation (`role="option"` with `aria-selected`), and trap focus within the overlay.

### 2. Shareable Micro-URL Architecture (`UrlCompressorService`)

- **Client-Side Compression Pipeline**: Compresses active tool input parameters into URL hash fragments using **LZ-string** (`LZString.compressToEncodedURIComponent`).
- **URL Payload Schema**:

```text
https://microtools.dev/#/tools/{toolId}?state={LZStringCompressedBase64Payload}
```

- **Decompression & Auto-Hydration Lifecycle**:
  1. Upon route navigation (`/tools/:toolId`), `UrlCompressorService` checks for the `?state=` query/hash parameter.
  2. The compressed string is decompressed via `LZString.decompressFromEncodedURIComponent(state)`.
  3. The decoded JSON object is validated against the tool's input schema and reactively sets the tool's input Signal Forms.
- **Zero Server Overhead**: 100% serverless, private payload sharing without remote database reliance or data expiration.

---

## Testing Strategy and Architecture (Vitest & Playwright)

Microtools enforces a robust dual-testing framework leveraging **Vitest** for unit/integration testing and **Playwright** for end-to-end (E2E) cross-browser & mobile viewport testing.

### 1. Unit & Component Testing with Vitest

- **Angular Workspace Integration**: Every library (`libs/core`, `libs/ui`, `libs/plugin-sdk`, `libs/tools/*`) contains a `vitest.config.ts` configured for instant in-memory test execution (`@analogjs/vitest-angular` / Vitest Angular plugin).
- **Reactive Signals Testing**: Tests verify Signal Forms state transitions, `computed()` data pipelines, and reactive signal inputs without requiring Zone.js overhead.
- **Web Worker Mocking**: Vitest worker bridge helpers (`@microtools/plugin-sdk/helpers`) mock background Web Worker `postMessage` event loops for deterministic, fast worker testing.
- **Code Coverage**: Enforces minimum 85% statement coverage across core services using Vitest v8 coverage (`@vitest/coverage-v8`).

### 2. End-to-End & Viewport Testing with Playwright (`apps/web-app-e2e`)

- **Cross-Browser & Device Matrix**: Playwright test suite executes across Chromium, Firefox, WebKit, Mobile Chrome (Pixel 7), and Mobile Safari (iPhone 14).
- **Mobile Viewport Test Scenarios (<768px)**:
  - Validates layout mode switching between **Single Pane Mode** (tab bar navigation) and **Stacked (Up/Down) Mode** (vertical split view).
  - Verifies touch target sizes (minimum `44px x 44px`) and bottom sheet drawer animations.
- **PWA & Offline Testing**: Playwright simulates Service Worker offline network modes (`context.setOffline(true)`) verifying IndexedDB local storage and tool execution without network connectivity.
- **Shareable Micro-URL & LZ-String Hydration**: Automated test specs navigate to encoded `#?state=...` URLs to verify payload decompression and parameter auto-hydration.
- **Automated Accessibility Auditing**: Integrated `@axe-core/playwright` audits every tool page and modal overlay for WCAG 2.1 AA/AAA compliance, ARIA landmark roles, and contrast ratios.

### 3. Angular CLI Model Context Protocol (MCP) Server Integration

Microtools integrates the Angular CLI MCP Server to enable automated, AI-driven code generation, schematics execution, and project maintenance.

- **MCP Configuration (`.antigravity/mcp.json`)**:

```json
{
  "mcpServers": {
    "angular-cli": {
      "command": "npx",
      "args": ["-y", "@angular/cli", "mcp"]
    }
  }
}
```

- **Capabilities**: Enables automatic generation of Angular standalone components, services, pipes, directives, and library packages using official `@angular/cli` schematics directly within the AI assistant workflow.

---

## Angular Workspace Architecture

Microtools uses an **Angular Workspace** structure (`angular.json`) to separate framework infrastructure, shared UI elements, plugin SDKs, and modular developer tool suites.

```text
microtools/
├── .antigravity/                    # AI Agent configuration
│   └── mcp.json                     # Angular CLI MCP Server configuration
├── .specs/                          # Project specifications & architecture blueprints
│   ├── 01-overview.md               # Master spec & vision
│   ├── 02-architecture.md           # Technical architecture & UI layout spec
│   ├── 03-plugin-architecture.md    # Plugin SDK, ToolRegistry, and Web Worker spec
│   └── 04-tool-catalog.md           # Built-in tools catalog spec
├── angular.json                     # Angular Workspace configuration
├── apps/
│   ├── web-app/                     # Main Angular 22 App (PWA, Shell, Command Palette, Router)
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── components/      # Header, Mobile Navigation, Command Palette Modal
│   │   │   │   ├── pages/           # Tool Detail Page, Category List, Settings
│   │   │   │   └── app.routes.ts
│   │   │   └── assets/              # Monaco worker scripts, PWA icons, manifest
│   └── web-app-e2e/                 # Playwright E2E Cross-Browser Test Suite (Desktop & Mobile)
├── libs/
│   ├── core/                        # Core Engine & Infrastructure Services
│   │   ├── registry/                # ToolRegistryService (metadata registration & lookup)
│   │   ├── storage/                 # IndexedDB / Dexie.js Persistence Service
│   │   ├── notifications/           # OperationTrackerService & NotificationService (Progress, Chime, a11y)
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
│       ├── web/                     # Flex/Grid Generator, SVG Optimizer (Worker), Color Lab, Cron Inspector, HTTP Headers Workbench
│       └── media/                   # Image Studio (EXIF+WASM Transcoder), Audio Waveform, PDF Studio, Binary Hex Studio
```
