import { MicrotoolDefinition, ToolCategory } from '@microtools/plugin-sdk';

export class ToolRegistryService {
  private static tools = new Map<string, MicrotoolDefinition>();

  static register(tool: MicrotoolDefinition): void {
    this.tools.set(tool.id, tool);
  }

  static get(id: string): MicrotoolDefinition | undefined {
    return this.tools.get(id);
  }

  static getAll(): MicrotoolDefinition[] {
    return Array.from(this.tools.values());
  }

  static getByCategory(category: ToolCategory): MicrotoolDefinition[] {
    return this.getAll().filter(t => t.category === category);
  }

  /**
   * Search tools by multi-attribute fuzzy matching (name, description, tags).
   */
  static search(query: string): MicrotoolDefinition[] {
    if (!query.trim()) return this.getAll();
    const q = query.toLowerCase().trim();

    return this.getAll().filter(tool => {
      const matchName = tool.name.toLowerCase().includes(q);
      const matchDesc = tool.description.toLowerCase().includes(q);
      const matchTags = tool.tags.some(tag => tag.toLowerCase().includes(q));
      return matchName || matchDesc || matchTags;
    }).sort((a, b) => {
      const aName = a.name.toLowerCase().includes(q);
      const bName = b.name.toLowerCase().includes(q);
      if (aName && !bName) return -1;
      if (!aName && bName) return 1;
      return 0;
    });
  }
}
