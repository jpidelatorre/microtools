import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import {
  MicroUrlService,
  StorageService,
  ThemeService,
  ToolRegistryService,
} from '@microtools/core';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import { tracerTool } from '@microtools/tools';
import { MonacoEditorComponent, Settings, Shell } from '@microtools/ui';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Shell, MonacoEditorComponent, Settings],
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
  protected readonly inputText = signal<string>('Hello Microtools');

  /** Settings dialog visibility */
  protected readonly isSettingsOpen = signal<boolean>(false);

  /** Copy URL share feedback */
  protected readonly shareCopied = signal<boolean>(false);

  /** Computed output from active tool execution */
  protected readonly outputText = computed<string>(() => {
    const tool = this.activeTool();
    const input = this.inputText();
    if (!tool) return '';
    try {
      const result = tool.execute({ input }) as Record<string, unknown>;
      return JSON.stringify(result, null, 2);
    } catch (e: unknown) {
      return `Error executing tool: ${e instanceof Error ? e.message : String(e)}`;
    }
  });

  constructor() {
    // Record tool history whenever input changes
    effect(() => {
      const tool = this.activeTool();
      const input = this.inputText();
      if (tool && input) {
        this.storage.saveToolHistory({
          toolId: tool.id,
          inputs: { input },
        });
      }
    });
  }

  ngOnInit(): void {
    this.registry.registerTool(tracerTool);
    this.restoreStateFromUrlOrDefaults();
  }

  private restoreStateFromUrlOrDefaults(): void {
    if (typeof window !== 'undefined' && window.location.hash) {
      const restored = this.microUrl.restoreFromHash(window.location.hash);
      if (restored) {
        this.selectTool(restored.toolId);
        const inputVal = restored.inputs['input'];
        if (typeof inputVal === 'string') {
          this.inputText.set(inputVal);
        }
        return;
      }
    }
    this.selectTool(tracerTool.id);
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
      inputs: { input: this.inputText() },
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
