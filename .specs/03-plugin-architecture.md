# Plugin Architecture and Registry Specification

This document details the developer plugin architecture, metadata registration system, self-contained Web Worker/WASM integration strategy, and internal tool extensibility model for **Microtools**.

---

## Architecture Overview and Design Principles

1. **Developer-Authored Plugins**: All tools are developed directly within the codebase (e.g. under `libs/tools/*`). There are no dynamic or untrusted third-party runtime plugins, eliminating the need for complex sandbox security proxies.

2. **Central Metadata Registration**: Plugins register their metadata (`MicrotoolDefinition`) with the central `ToolRegistryService` upon app startup or lazy module loading. This enables instant search indexing in the Command Palette (`Cmd+K`), routing, and category navigation.

3. **Encapsulated Web Worker Ownership**: Web Workers are used **exclusively for heavy compute operations and WebAssembly (WASM)**. Each plugin is responsible for instantiating, communicating with, and disposing of its own Web Worker internally.

4. **Internal Tool Extensibility**: Microtools ("studios", "playgrounds", "transformers", "converters") are designed around internal **Extension Registries**. Developers can easily register new string transformation cases, data format providers, markdown syntax plugins, token payload decoders, or regex presets without modifying core view components.

---

## 1. Plugin Metadata and Interface (`libs/plugin-sdk`)

Every tool implements the `MicrotoolDefinition` interface to declare its identity, parameters, and execution logic.

```typescript
export type ToolCategory = 'text' | 'web' | 'preview' | 'conversion';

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
  tags: string[];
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

Individual microtools are designed to be internally extensible so developers can add new transformation rules, format providers, syntax plugins, decoders, or visual generators without modifying core tool components.

```mermaid
flowchart TD
    subgraph Studio["JSON / Data Studio"]
        JSON["JSON Provider"] --> DataReg["Data Format Registry"]
        YAML["YAML Provider"] --> DataReg
        TOML["TOML Provider"] --> DataReg
        XML["Custom XML Provider"] --> DataReg
        DataReg --> StudioUI["Data Studio UI (Dynamic Format Select)"]
    end

    subgraph Transformer["String Transformer"]
        Case["Case Handlers"] --> StrReg["String Transformer Registry"]
        Enc["Encode/Decode Handlers"] --> StrReg
        Clean["Custom Regex Cleaners"] --> StrReg
        StrReg --> TransUI["Transformer UI (Dynamic Options & Output)"]
    end
```

### Extensibility Patterns & Registries

#### A. Extensible String Transformer (`text-case-transformer`)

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

// Built-in registration example
StringTransformerRegistry.register({
  id: 'camel-case',
  name: 'camelCase',
  group: 'case',
  transform: (str) => str.replace(/(?:^\w|[A-Z]|\b\w|\s+)/g, (match, index) =>
    +match === 0 ? '' : index === 0 ? match.toLowerCase() : match.toUpperCase()
  )
});
```

#### B. Extensible Data Format Provider (`text-json-studio` & `convert-data-converter`)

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
```

#### C. Extensible Markdown Syntax & Renderer (`text-markdown-studio`)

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
        HWASM -->|postMessage Transferable| HRes["Plugin Receives Output"]
    end
```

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
    Dev->>Tool: (Optional) Register Tool Extensions (Format/Transformation)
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
