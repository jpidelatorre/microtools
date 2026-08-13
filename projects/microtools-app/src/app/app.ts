import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToolRegistryService } from '@microtools/core';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import { tracerTool } from '@microtools/tools';
import { MonacoEditorComponent, Shell } from '@microtools/ui';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Shell, MonacoEditorComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  protected readonly title = signal('Microtools');
  protected readonly registry = inject(ToolRegistryService);
  protected readonly tools = this.registry.allTools;

  /** Active selected tool */
  protected readonly activeTool = signal<MicrotoolDefinition | null>(null);

  /** User input signal */
  protected readonly inputText = signal<string>('Hello Microtools');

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

  ngOnInit(): void {
    this.registry.registerTool(tracerTool);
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
}
