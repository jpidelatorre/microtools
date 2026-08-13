import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import {
  MicroUrlService,
  StorageService,
  ThemeService,
  ToolRegistryService,
} from '@microtools/core';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import { dataFormatStudio, FormatType, DataOperation, tracerTool } from '@microtools/tools';
import { MonacoEditorComponent, Settings, Shell, TreeView } from '@microtools/ui';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Shell, MonacoEditorComponent, Settings, TreeView],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  protected readonly title = signal('Microtools');
  protected readonly registry = inject(ToolRegistryService);
  protected readonly storage = inject(StorageService);
  protected readonly microUrl = inject(MicroUrlService);
  protected readonly theme = inject(ThemeService);

  protected readonly tools = this.registry.allTools;

  /** Active selected tool */
  protected readonly activeTool = signal<MicrotoolDefinition | null>(null);

  /** User input signal */
  protected readonly inputText = signal<string>('');

  /** Data Studio specific options */
  protected readonly sourceFormat = signal<FormatType>('json');
  protected readonly targetFormat = signal<FormatType>('yaml');
  protected readonly operation = signal<DataOperation>('format');
  protected readonly indentSize = signal<number>(2);

  /** Settings dialog visibility */
  protected readonly isSettingsOpen = signal<boolean>(false);

  /** Copy URL share feedback */
  protected readonly shareCopied = signal<boolean>(false);

  /** Active execution result */
  protected readonly executionResult = computed(() => {
    const tool = this.activeTool();
    const input = this.inputText();
    if (!tool) {
      return { output: '', parsedData: null, isValid: true, error: undefined };
    }

    try {
      if (tool.id === 'text-data-studio') {
        const res = tool.execute({
          sourceText: input,
          sourceFormat: this.sourceFormat(),
          targetFormat: this.targetFormat(),
          operation: this.operation(),
          indentSize: this.indentSize(),
        }) as {
          output: string;
          parsedData: unknown;
          isValid: boolean;
          error?: string;
        };
        return res;
      }

      // Default generic tool runner (tracerTool etc.)
      const res = tool.execute({ input }) as Record<string, unknown>;
      return {
        output: JSON.stringify(res, null, 2),
        parsedData: res,
        isValid: true,
      };
    } catch (e: unknown) {
      return {
        output: '',
        parsedData: null,
        isValid: false,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  });

  protected readonly outputText = computed<string>(() => this.executionResult().output ?? '');
  protected readonly parsedData = computed<unknown>(() => this.executionResult().parsedData);
  protected readonly hasError = computed<boolean>(() => !this.executionResult().isValid);
  protected readonly errorMessage = computed<string | undefined>(
    () => this.executionResult().error
  );

  /** Output editor language based on active format / operation */
  protected readonly outputLanguage = computed<string>(() => {
    if (this.activeTool()?.id === 'text-data-studio') {
      if (this.operation() === 'convert') {
        const tgt = this.targetFormat();
        return tgt === 'toml' ? 'ini' : tgt;
      }
      const src = this.sourceFormat();
      return src === 'toml' ? 'ini' : src;
    }
    return 'json';
  });

  constructor() {
    // Record tool history whenever input changes
    effect(() => {
      const tool = this.activeTool();
      const input = this.inputText();
      if (tool && input) {
        this.storage.saveToolHistory({
          toolId: tool.id,
          inputs: {
            input,
            sourceFormat: this.sourceFormat(),
            targetFormat: this.targetFormat(),
            operation: this.operation(),
          },
        });
      }
    });
  }

  ngOnInit(): void {
    this.registry.registerTool(tracerTool);
    this.registry.registerTool(dataFormatStudio);
    this.restoreStateFromUrlOrDefaults();
  }

  private restoreStateFromUrlOrDefaults(): void {
    if (typeof window !== 'undefined' && window.location.hash) {
      const restored = this.microUrl.restoreFromHash(window.location.hash);
      if (restored) {
        this.selectTool(restored.toolId);
        const inputVal = restored.inputs['input'] ?? restored.inputs['sourceText'];
        if (typeof inputVal === 'string') {
          this.inputText.set(inputVal);
        }
        if (restored.inputs['sourceFormat']) {
          this.sourceFormat.set(restored.inputs['sourceFormat'] as FormatType);
        }
        if (restored.inputs['targetFormat']) {
          this.targetFormat.set(restored.inputs['targetFormat'] as FormatType);
        }
        if (restored.inputs['operation']) {
          this.operation.set(restored.inputs['operation'] as DataOperation);
        }
        return;
      }
    }
    // Default to dataFormatStudio
    this.selectTool(dataFormatStudio.id);
  }

  selectTool(toolId: string): void {
    const found = this.registry.getTool(toolId);
    if (found) {
      this.activeTool.set(found);
      const defaultVal = found.inputs[0]?.defaultValue;
      if (typeof defaultVal === 'string') {
        this.inputText.set(defaultVal);
      }
    }
  }

  openSettings(): void {
    this.isSettingsOpen.set(true);
  }

  async shareToolState(): Promise<void> {
    const tool = this.activeTool();
    if (!tool) return;

    const shareUrl = this.microUrl.createShareUrl({
      toolId: tool.id,
      inputs: {
        input: this.inputText(),
        sourceFormat: this.sourceFormat(),
        targetFormat: this.targetFormat(),
        operation: this.operation(),
      },
    });

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        this.shareCopied.set(true);
        setTimeout(() => this.shareCopied.set(false), 2000);
      } catch (e) {
        console.warn('Clipboard write failed:', e);
      }
    }
  }
}
