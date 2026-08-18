import { Component, input, output, signal, computed } from '@angular/core';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';

export interface CategoryGroup {
  name: string;
  tools: MicrotoolDefinition[];
}

@Component({
  selector: 'microtools-tool-explorer',
  templateUrl: './tool-explorer.html',
  styleUrl: './tool-explorer.css',
})
export class ToolExplorer {
  /** List of all available registered microtools */
  readonly tools = input<MicrotoolDefinition[]>([]);

  /** Currently selected tool ID in the workspace */
  readonly activeToolId = input<string | null>(null);

  /** Active view mode ('tools', 'favorites', 'settings') */
  readonly activeView = input<string>('tools');

  /** List of pinned/favorite tool IDs */
  readonly pinnedToolIds = input<string[]>([]);

  /** Emitted when a tool is clicked or activated via Enter key */
  readonly toolSelect = output<MicrotoolDefinition>();

  /** Emitted when a tool's favorite/pin status is toggled */
  readonly togglePin = output<string>();

  /** Emitted when user clicks to open the settings modal */
  readonly openSettings = output<void>();

  /** Emitted to collapse/close the side bar */
  readonly close = output<void>();

  /** Search query state */
  readonly searchQuery = signal<string>('');

  /** Collapsed category names */
  readonly collapsedCategories = signal<Set<string>>(new Set());

  /** Filtered tools matching search query */
  readonly filteredTools = computed<MicrotoolDefinition[]>(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const all = this.tools();
    if (!q) {
      return all;
    }
    return all.filter((tool) => {
      const matchName = tool.name.toLowerCase().includes(q);
      const matchDesc = tool.description.toLowerCase().includes(q);
      const matchTags = tool.tags?.some((t) => t.toLowerCase().includes(q)) ?? false;
      const matchCategory = tool.category?.toLowerCase().includes(q) ?? false;
      const matchId = tool.id.toLowerCase().includes(q);
      return matchName || matchDesc || matchTags || matchCategory || matchId;
    });
  });

  /** Tools grouped by category */
  readonly groupedTools = computed<CategoryGroup[]>(() => {
    const map = new Map<string, MicrotoolDefinition[]>();
    for (const tool of this.filteredTools()) {
      const category = tool.category || 'General';
      const existing = map.get(category) ?? [];
      existing.push(tool);
      map.set(category, existing);
    }

    return Array.from(map.entries()).map(([name, tools]) => ({
      name,
      tools,
    }));
  });

  /** Favorite / pinned tools matching search */
  readonly favoriteTools = computed<MicrotoolDefinition[]>(() => {
    const pinned = new Set(this.pinnedToolIds());
    return this.filteredTools().filter((tool) => pinned.has(tool.id));
  });

  onSearchInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    this.searchQuery.set(inputEl.value);
  }

  clearSearch(): void {
    this.searchQuery.set('');
  }

  onToolClick(tool: MicrotoolDefinition): void {
    this.toolSelect.emit(tool);
  }

  onToolKeydown(event: KeyboardEvent, tool: MicrotoolDefinition): void {
    if (event.key === 'Enter') {
      this.toolSelect.emit(tool);
      event.preventDefault();
    }
  }

  toggleCategory(category: string): void {
    this.collapsedCategories.update((current) => {
      const updated = new Set(current);
      if (updated.has(category)) {
        updated.delete(category);
      } else {
        updated.add(category);
      }
      return updated;
    });
  }

  isCategoryCollapsed(category: string): boolean {
    return this.collapsedCategories().has(category);
  }

  isPinned(toolId: string): boolean {
    return this.pinnedToolIds().includes(toolId);
  }

  onTogglePin(event: Event, toolId: string): void {
    event.stopPropagation();
    this.togglePin.emit(toolId);
  }

  getToolIcon(icon: string): string {
    if (icon === 'file-code') return '📄';
    if (icon === 'git-compare') return '🔀';
    if (icon === 'key') return '🔑';
    if (icon === 'binary') return '🔢';
    if (icon === 'case') return '🔤';
    return '⚡';
  }
}
