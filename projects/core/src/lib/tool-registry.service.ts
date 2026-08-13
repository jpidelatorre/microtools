import { Injectable, signal, computed, Signal } from '@angular/core';
import { MicrotoolDefinition, ToolCategory } from '@microtools/plugin-sdk';

@Injectable({
  providedIn: 'root',
})
export class ToolRegistryService {
  private readonly toolsMap = signal<Map<string, MicrotoolDefinition>>(new Map());

  /** All registered tools */
  readonly allTools = computed(() => Array.from(this.toolsMap().values()));

  /** Register a microtool */
  registerTool(tool: MicrotoolDefinition): void {
    const current = new Map(this.toolsMap());
    if (current.has(tool.id)) {
      console.warn(`Tool with ID "${tool.id}" is already registered. Overwriting.`);
    }
    current.set(tool.id, tool);
    this.toolsMap.set(current);
  }

  /** Retrieve a tool definition by ID */
  getTool(id: string): MicrotoolDefinition | undefined {
    return this.toolsMap().get(id);
  }

  /** Return a computed signal of tools filtered by category */
  getToolsByCategory(category: ToolCategory): Signal<MicrotoolDefinition[]> {
    return computed(() => this.allTools().filter((tool) => tool.category === category));
  }

  /** Return a computed signal of tools matching a search query */
  searchTools(query: string): Signal<MicrotoolDefinition[]> {
    return computed(() => {
      const q = query.trim().toLowerCase();
      if (!q) {
        return this.allTools();
      }
      return this.allTools().filter((tool) => {
        const matchName = tool.name.toLowerCase().includes(q);
        const matchDesc = tool.description.toLowerCase().includes(q);
        const matchTags = tool.tags.some((tag) => tag.toLowerCase().includes(q));
        const matchId = tool.id.toLowerCase().includes(q);
        return matchName || matchDesc || matchTags || matchId;
      });
    });
  }
}
