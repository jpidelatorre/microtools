import { Component, input, output, signal, computed } from '@angular/core';
import { getToolIcon, ToolHistoryEntry } from '@microtools/core';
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

  /** Recent cross-tool execution history entries */
  readonly recentHistory = input<ToolHistoryEntry[]>([]);

  /** Emitted when a tool is clicked or activated via Enter key */
  readonly toolSelect = output<MicrotoolDefinition>();

  /** Emitted when a tool's favorite/pin status is toggled */
  readonly togglePin = output<string>();

  /** Emitted when a recent history entry is clicked */
  readonly historySelect = output<ToolHistoryEntry>();

  /** Emitted when the user clears recent history */
  readonly clearHistory = output<void>();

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
    const groups: Record<string, MicrotoolDefinition[]> = {};
    for (const tool of this.filteredTools()) {
      const cat = tool.category ? tool.category.toUpperCase() : 'OTHER';
      if (!groups[cat]) {
        groups[cat] = [];
      }
      groups[cat].push(tool);
    }
    return Object.keys(groups).map((name) => ({
      name,
      tools: groups[name],
    }));
  });

  /** Favorite / pinned tools matching search */
  readonly favoriteTools = computed<MicrotoolDefinition[]>(() => {
    const pinned = new Set(this.pinnedToolIds());
    return this.tools().filter((tool) => pinned.has(tool.id));
  });

  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchQuery.set(target.value);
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
    return getToolIcon(icon);
  }

  getToolById(toolId: string): MicrotoolDefinition | undefined {
    return this.tools().find((t) => t.id === toolId);
  }

  getHistoryPreview(entry: ToolHistoryEntry): string {
    for (const val of Object.values(entry.inputs ?? {})) {
      if (typeof val === 'string' && val.trim().length > 0) {
        const singleLine = val.trim().replace(/\s+/g, ' ');
        return singleLine.length > 48 ? `${singleLine.slice(0, 48)}…` : singleLine;
      }
    }
    return 'Saved inputs';
  }

  formatHistoryTime(timestamp: number): string {
    try {
      return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }
}
