# Plugin Architecture and Registry Specification

This document details the developer plugin architecture, metadata registration system, self-contained Web Worker/WASM integration strategy, and internal tool extensibility model for **Microtools**.

---

## Architecture Overview and Design Principles

1. **Developer-Authored Plugins**: All tools are developed directly within the codebase (e.g. under `libs/tools/*`). There are no dynamic or untrusted third-party runtime plugins, eliminating the need for complex sandbox security proxies.

2. **Central Metadata Registration**: Plugins register their metadata (`MicrotoolDefinition`) with the central `ToolRegistryService` upon app startup or lazy module loading. This enables instant search indexing in the Command Palette (`Cmd+K`), routing, and category navigation.

3. **Encapsulated Web Worker Ownership**: Web Workers are used **exclusively for heavy compute operations and WebAssembly (WASM)**. Each plugin is responsible for instantiating, communicating with, and disposing of its own Web Worker internally.

4. **Default Features Implemented as Extensions**: All standard, out-of-the-box capabilities (e.g. JSON, YAML, TOML, CSV, and XML parsing in Data Format Studio, or camelCase and Base64 in Text Transformer) are implemented as **built-in extension modules** registered to the tool's extension registry. Tool UI components contain zero hardcoded format logic, treating default features and custom developer extensions identically.

---

## 1. Plugin Metadata and Interface (`libs/plugin-sdk`)

Every tool implements the `MicrotoolDefinition` interface to declare its identity, parameters, and execution logic.

```typescript
export type ToolCategory = 'text' | 'web' | 'media';

export interface MicrotoolInputParam<T = any> {
  id: string;
  label: string;
  type: 'text' | 'code' | 'file' | 'select' | 'boolean' | 'number';
  defaultValue?: T;
  options?: { label: string; value: any }[];
  placeholder?: string;
  language?: string; // For Monaco Code inputs
}

export interface MicrotoolOutputParam<T = any> {
  id: string;
  label: string;
  type: 'text' | 'code' | 'image' | 'diff' | 'json' | 'binary' | 'html';
  language?: string; // For Monaco Code outputs
}

export interface MicrotoolDefinition<TInput = Record<string, any>, TOutput = Record<string, any>> {
  id: string;
  name: string;
  category: ToolCategory;
  description: string;
  icon: string;
  tags: string[];                        // Search keywords for multi-attribute indexing (e.g. ['json', 'yaml', 'formatter'])
  defaultSettings?: Record<string, any>; // Default per-tool settings persisted in IndexedDB
  inputs: MicrotoolInputParam[];
  outputs: MicrotoolOutputParam[];

  /**
   * Main execution handler called when inputs change.
   * Light tools execute directly synchronously or async.
   * Heavy tools delegate to their internal Web Worker / WASM.
   */
  execute(inputs: TInput, context: MicrotoolContext): Promise<TOutput> | TOutput;

  /**
   * Optional lifecycle hook called when user navigates away from the tool.
   * Used by plugins to terminate internal Web Workers or free WASM memory.
   */
  destroy?(): void;
}

export interface MicrotoolContext {
  signal?: AbortSignal;
  updateProgress?: (percent: number, message?: string) => void;
}
```

---

## 2. Tool Registry Service (`libs/core/registry`)

The `ToolRegistryService` acts as the single source of truth for all registered tools in the application.

```typescript
import { Injectable, signal, computed } from '@angular/core';
import { MicrotoolDefinition, ToolCategory } from '@microtools/plugin-sdk';

@Injectable({ providedIn: 'root' })
export class ToolRegistryService {
  private readonly toolsMap = signal<Map<string, MicrotoolDefinition>>(new Map());

  /** All registered tools list */
  readonly allTools = computed(() => Array.from(this.toolsMap().values()));

  /** Register a developer plugin */
  registerTool(tool: MicrotoolDefinition): void {
    const currentMap = new Map(this.toolsMap());
    if (currentMap.has(tool.id)) {
      console.warn(`Tool with ID ${tool.id} is already registered. Overwriting.`);
    }
    currentMap.set(tool.id, tool);
    this.toolsMap.set(currentMap);
  }

  /** Get a specific tool by ID */
  getTool(id: string): MicrotoolDefinition | undefined {
    return this.toolsMap().get(id);
  }

  /** Get tools filtered by category */
  getToolsByCategory(category: ToolCategory): MicrotoolDefinition[] {
    return this.allTools().filter((tool) => tool.category === category);
  }

  /** Search tools for Command Palette (fuzzy search across name, description, tags) */
  searchTools(query: string): MicrotoolDefinition[] {
    const q = query.toLowerCase().trim();
    if (!q) return this.allTools();
    return this.allTools().filter(
      (tool) =>
        tool.name.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.tags.some((tag) => tag.toLowerCase().includes(q))
    );
  }
}
```

---

## 3. Extensible Tool Framework (`libs/plugin-sdk/extensions`)

Individual microtools are designed to be internally extensible. **Default features are implemented as extensions**, ensuring tool UI components remain pure renderers that query their respective extension registries.

```mermaid
flowchart TD
    subgraph BuiltIn["Built-in Default Extensions"]
        JSON["JSON Provider (Built-in)"]
        YAML["YAML Provider (Built-in)"]
        TOML["TOML Provider (Built-in)"]
    end

    subgraph Custom["Developer Extensions"]
        XML["XML Provider (Custom)"]
        HCL["HCL Provider (Custom)"]
    end

    JSON --> DataReg["DataFormatRegistry"]
    YAML --> DataReg
    TOML --> DataReg
    XML --> DataReg
    HCL --> DataReg

    DataReg --> StudioUI["Data Studio UI (Queries Registered Format Providers)"]
```

### Extensibility Registries & Default Extension Registrations

#### A. Data Format Registry & Built-in Providers (`text-data-studio`)

The Data Format Studio relies on `DataFormatRegistry`. Out-of-the-box support for JSON, YAML, TOML, CSV, and XML is registered via default extension modules at app startup:

```typescript
export interface DataFormatProvider {
  id: string;
  label: string;
  fileExtensions: string[];
  monacoLanguage: string;
  parse: (content: string) => any;
  stringify: (data: any, options?: Record<string, any>) => string;
}

export class DataFormatRegistry {
  private static formats = new Map<string, DataFormatProvider>();

  static register(format: DataFormatProvider): void {
    this.formats.set(format.id, format);
  }

  static get(id: string): DataFormatProvider | undefined {
    return this.formats.get(id);
  }

  static getAll(): DataFormatProvider[] {
    return Array.from(this.formats.values());
  }
}

// Built-in Default Extension 1: JSON Format Provider
DataFormatRegistry.register({
  id: 'json',
  label: 'JSON',
  fileExtensions: ['.json'],
  monacoLanguage: 'json',
  parse: (content) => JSON.parse(content),
  stringify: (data, opts) => JSON.stringify(data, null, opts?.['indent'] || 2)
});

// Built-in Default Extension 2: YAML Format Provider
DataFormatRegistry.register({
  id: 'yaml',
  label: 'YAML',
  fileExtensions: ['.yaml', '.yml'],
  monacoLanguage: 'yaml',
  parse: (content) => yamlParse(content),
  stringify: (data, opts) => yamlStringify(data, opts)
});

// Built-in Default Extension 3: TOML Format Provider
DataFormatRegistry.register({
  id: 'toml',
  label: 'TOML',
  fileExtensions: ['.toml'],
  monacoLanguage: 'toml',
  parse: (content) => tomlParse(content),
  stringify: (data) => tomlStringify(data)
});
```

#### B. String Transformer Registry & Built-in Handlers (`text-transformer-studio`)

Default string transformers (camelCase, snake_case, kebab-case, Base64, ROT13) register as default extensions:

```typescript
export interface StringTransformationHandler {
  id: string;
  name: string;
  group: 'case' | 'encode' | 'format' | 'clean' | 'custom';
  transform: (input: string) => string;
}

export class StringTransformerRegistry {
  private static handlers = new Map<string, StringTransformationHandler>();

  static register(handler: StringTransformationHandler): void {
    this.handlers.set(handler.id, handler);
  }

  static get(id: string): StringTransformationHandler | undefined {
    return this.handlers.get(id);
  }

  static getAll(): StringTransformationHandler[] {
    return Array.from(this.handlers.values());
  }
}

// Built-in Default Extension: camelCase
StringTransformerRegistry.register({
  id: 'camel-case',
  name: 'camelCase',
  group: 'case',
  transform: (str) => str.replace(/(?:^\w|[A-Z]|\b\w|\s+)/g, (match, index) =>
    +match === 0 ? '' : index === 0 ? match.toLowerCase() : match.toUpperCase()
  )
});

// Built-in Default Extension: Base64 Encode
StringTransformerRegistry.register({
  id: 'base64-encode',
  name: 'Base64 Encode',
  group: 'encode',
  transform: (str) => btoa(str)
});
```

#### C. Markdown Plugin Registry & Built-in Extensions (`text-markdown-studio`)

Default Markdown capabilities (GFM tables, KaTeX math, Mermaid diagrams) register as default syntax extensions:

```typescript
export interface MarkdownSyntaxPlugin {
  id: string;
  name: string;
  configureRemark?: (remarkCompiler: any) => void;
  configureRehype?: (rehypeCompiler: any) => void;
  customComponents?: Record<string, any>;
}

export class MarkdownPluginRegistry {
  private static plugins: MarkdownSyntaxPlugin[] = [];

  static register(plugin: MarkdownSyntaxPlugin): void {
    this.plugins.push(plugin);
  }

  static getAll(): MarkdownSyntaxPlugin[] {
    return this.plugins;
  }
}
```

---

## 4. Web Worker and WebAssembly (WASM) Plugin Integration

Web Workers are **not** managed globally by the shell framework. Instead, **each plugin manages its own Web Worker internally** when background computation is required.

```mermaid
flowchart TD
    subgraph Light["Lightweight Plugin"]
        LMain["Main Thread: execute(inputs)"] --> LProc["JSON.stringify / Regex"] --> LOut["Return Output"]
    end

    subgraph Heavy["Heavy Plugin (e.g. Image Transcoder / WASM)"]
        HMain["Main Thread: Plugin.execute()"] --> HWork["Plugin Worker Instance"]
        HWork --> HWASM["Load WASM & Process Off Main Thread"]
        HWork -->|postMessage Progress/Pause/Cancel| HOpTracker["OperationTrackerService"]
        HWASM -->|postMessage Transferable| HRes["Plugin Receives Output"]
    end
```

### Standardized Worker Progress and Job Control Interface

Heavy plugins that utilize Web Workers post standardized progress updates and listen for control messages from `OperationTrackerService`:

```typescript
export interface WorkerProgressMessage {
  type: 'PROGRESS' | 'PAUSED' | 'RESUMED' | 'CANCELLED' | 'COMPLETE' | 'ERROR';
  progressPercent?: number;       // 0 to 100
  elapsedTimeMs?: number;         // Time elapsed in ms
  estimatedRemainingMs?: number;   // Estimated time remaining in ms
  payload?: any;                  // Result buffer or data
  error?: string;                 // Error message if type === 'ERROR'
}

export interface WorkerControlMessage {
  type: 'PAUSE' | 'RESUME' | 'CANCEL';
}
```

- **Progress Reporting**: The Web Worker periodically posts `{ type: 'PROGRESS', progressPercent: 45, elapsedTimeMs: 1200, estimatedRemainingMs: 1500 }`.
- **Job Control Messages**:
  - `PAUSE`: Web Worker pauses calculation loop or WASM processing steps and emits `{ type: 'PAUSED' }`.
  - `RESUME`: Web Worker resumes computation loop and emits `{ type: 'RESUMED' }`.
  - `CANCEL`: Web Worker terminates processing, cleans up allocated WASM memory buffers, and self-terminates (`self.close()`).

### Example: Heavy Image Transcoder Plugin with Encapsulated Web Worker

#### 1. Internal Plugin Worker (`libs/tools/conversion/image-transcoder.worker.ts`)

```typescript
/// <reference lib="webworker" />

self.onmessage = async (event: MessageEvent<{ fileBuffer: ArrayBuffer; format: string; quality: number }>) => {
  const { fileBuffer, format, quality } = event.data;

  try {
    // Perform heavy canvas / WebAssembly image transcoding off main thread
    const blob = new Blob([fileBuffer]);
    const imageBitmap = await createImageBitmap(blob);

    const canvas = new OffscreenCanvas(imageBitmap.width, imageBitmap.height);
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(imageBitmap, 0, 0);

    const convertedBlob = await canvas.convertToBlob({ type: `image/${format}`, quality });
    const resultBuffer = await convertedBlob.arrayBuffer();

    // Transfer result buffer back without copying memory
    self.postMessage({ success: true, resultBuffer }, [resultBuffer]);
  } catch (err: any) {
    self.postMessage({ success: false, error: err.message });
  }
};
```

#### 2. Plugin Definition with Self-Managed Worker (`libs/tools/conversion/image-transcoder.ts`)

```typescript
import { MicrotoolDefinition } from '@microtools/plugin-sdk';

export class ImageTranscoderPlugin implements MicrotoolDefinition {
  id = 'convert-image-transcoder';
  name = 'Image Transcoder';
  category = 'conversion' as const;
  description = 'Convert PNG, JPEG, WebP, and AVIF images using WebAssembly and OffscreenCanvas';
  icon = 'image-convert';
  tags = ['image', 'webp', 'avif', 'png', 'jpg', 'converter'];

  inputs = [
    { id: 'file', label: 'Image File', type: 'file' as const },
    { id: 'format', label: 'Target Format', type: 'select' as const, defaultValue: 'webp',
      options: [{ label: 'WebP', value: 'webp' }, { label: 'AVIF', value: 'avif' }, { label: 'PNG', value: 'png' }]
    },
    { id: 'quality', label: 'Quality', type: 'number' as const, defaultValue: 0.85 }
  ];

  outputs = [{ id: 'resultImage', label: 'Converted Image', type: 'image' as const }];

  // Plugin manages its own Web Worker instance
  private worker: Worker | null = null;

  private getWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(
        new URL('./image-transcoder.worker.ts', import.meta.url),
        { type: 'module' }
      );
    }
    return this.worker;
  }

  async execute(inputs: { file: File; format: string; quality: number }) {
    if (!inputs.file) throw new Error('No image file selected');

    const fileBuffer = await inputs.file.arrayBuffer();
    const worker = this.getWorker();

    return new Promise<{ resultImage: Blob }>((resolve, reject) => {
      worker.onmessage = (event) => {
        if (event.data.success) {
          const blob = new Blob([event.data.resultBuffer], { type: `image/${inputs.format}` });
          resolve({ resultImage: blob });
        } else {
          reject(new Error(event.data.error));
        }
      };

      // Transfer ArrayBuffer to worker zero-copy
      worker.postMessage(
        { fileBuffer, format: inputs.format, quality: inputs.quality },
        [fileBuffer]
      );
    });
  }

  // Cleanup worker when tool is destroyed/unmounted
  destroy() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }
}
```

---

## Summary: Plugin Registration Flow

```mermaid
sequenceDiagram
    autonumber
    participant Dev as Developer
    participant Tool as Plugin Module
    participant Reg as ToolRegistryService
    participant Shell as App Shell / Cmd+K
    participant Exec as Execution Engine

    Dev->>Tool: Author tool in libs/tools/<category>/
    Dev->>Tool: Register Default Extensions (e.g. JSON/YAML/TOML Providers)
    AppInit->>Reg: ToolRegistryService.registerTool(plugin)
    Reg->>Shell: Register route & add to Cmd+K index
    User->>Shell: Select Tool & Provide Inputs
    Shell->>Exec: Trigger Plugin.execute(inputs)
    alt Light Tool
        Exec->>Tool: Synchronous / Async Main Thread Execution
    else Heavy Compute / WASM
        Exec->>Tool: Delegate to Internal Web Worker
    end
    Tool->>Shell: Return Output Signals
```
