import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, output, signal } from '@angular/core';
import { getToolIcon, PersistedTabState } from '@microtools/core';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import { formatHistoryPreview } from '../shared/history-preview';

export interface CategoryGroup {
  name: string;
  sectionId: string;
  tools: MicrotoolDefinition[];
}

export const FAVORITES_SECTION_ID = 'section:favorites';
export const RECENT_SECTION_ID = 'section:recent';

export function categorySectionId(categoryName: string): string {
  return `category:${categoryName.toUpperCase()}`;
}

@Component({
  selector: 'microtools-tool-explorer',
  imports: [NgTemplateOutlet],
  templateUrl: './tool-explorer.html',
  styleUrl: './tool-explorer.css',
})
export class ToolExplorer {
  readonly FAVORITES_SECTION_ID = FAVORITES_SECTION_ID;
  readonly RECENT_SECTION_ID = RECENT_SECTION_ID;

  /** List of all available registered microtools */
  readonly tools = input<MicrotoolDefinition[]>([]);

  /** Currently selected tool ID in the workspace */
  readonly activeToolId = input<string | null>(null);

  /** List of pinned/favorite tool IDs */
  readonly pinnedToolIds = input<string[]>([]);

  /** Recent tab-backed history entries */
  readonly recentHistory = input<PersistedTabState[]>([]);

  /** Currently open Workspace Tab IDs */
  readonly openTabIds = input<string[]>([]);

  /** Persisted collapsed section IDs */
  readonly collapsedSections = input<string[]>([]);

  /** Emitted when a tool is clicked */
  readonly toolSelect = output<MicrotoolDefinition>();

  /** Emitted when a tool's favorite/pin status is toggled */
  readonly togglePin = output<string>();

  /** Emitted when a recent history entry is clicked */
  readonly historySelect = output<PersistedTabState>();

  /** Emitted when the user clears recent history */
  readonly clearHistory = output<void>();

  /** Emitted when a collapsible section header is toggled */
  readonly toggleSection = output<string>();

  /** Emitted to collapse/close the side bar */
  readonly close = output<void>();

  /** Search query state */
  readonly searchQuery = signal<string>('');

  readonly isSearchActive = computed<boolean>(() => this.searchQuery().trim().length > 0);

  private readonly collapsedSectionSet = computed<Set<string>>(
    () => new Set(this.collapsedSections()),
  );

  private readonly openTabIdSet = computed<Set<string>>(() => new Set(this.openTabIds()));

  /** Filtered tools matching search query */
  readonly filteredTools = computed<MicrotoolDefinition[]>(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const all = this.tools();
    if (!q) {
      return all;
    }
    return all.filter((tool) => this.matchesTool(tool, q));
  });

  /** Tools grouped by uppercase category */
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
      sectionId: categorySectionId(name),
      tools: groups[name],
    }));
  });

  /** Favorite / pinned tools matching search query */
  readonly favoriteTools = computed<MicrotoolDefinition[]>(() => {
    const pinned = new Set(this.pinnedToolIds());
    return this.filteredTools().filter((tool) => pinned.has(tool.id));
  });

  /** Recent history entries matching search query */
  readonly filteredHistory = computed<PersistedTabState[]>(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const history = this.recentHistory();
    if (!q) {
      return history;
    }
    return history.filter((entry) => {
      const tool = this.getToolById(entry.toolId);
      if (tool && this.matchesTool(tool, q)) {
        return true;
      }
      if (entry.toolId.toLowerCase().includes(q)) {
        return true;
      }
      return this.getHistoryPreview(entry).toLowerCase().includes(q);
    });
  });

  readonly hasAnySearchResults = computed<boolean>(
    () =>
      this.favoriteTools().length > 0 ||
      this.groupedTools().length > 0 ||
      this.filteredHistory().length > 0,
  );

  readonly showClearHistory = computed<boolean>(
    () => this.recentHistory().length > 0 && !this.isSearchActive(),
  );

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

  onToggleSection(sectionId: string): void {
    this.toggleSection.emit(sectionId);
  }

  isSectionExpanded(sectionId: string): boolean {
    if (this.isSearchActive()) {
      return true;
    }
    return !this.collapsedSectionSet().has(sectionId);
  }

  sectionDomId(sectionId: string): string {
    return `explorer-${sectionId.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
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

  isTabOpen(tabId: string): boolean {
    return this.openTabIdSet().has(tabId);
  }

  getHistoryTooltip(entry: PersistedTabState): string {
    const toolName = this.getToolById(entry.toolId)?.name ?? entry.toolId;
    return `${this.isTabOpen(entry.tabId) ? 'Switch to' : 'Reopen'} ${toolName}`;
  }

  getHistoryPreview(entry: PersistedTabState): string {
    return formatHistoryPreview(entry, 48, 'Saved inputs');
  }

  formatHistoryTime(timestamp: number): string {
    try {
      return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }

  private matchesTool(tool: MicrotoolDefinition, q: string): boolean {
    const matchName = tool.name.toLowerCase().includes(q);
    const matchDesc = tool.description.toLowerCase().includes(q);
    const matchTags = tool.tags?.some((t) => t.toLowerCase().includes(q)) ?? false;
    const matchCategory = tool.category?.toLowerCase().includes(q) ?? false;
    const matchId = tool.id.toLowerCase().includes(q);
    return matchName || matchDesc || matchTags || matchCategory || matchId;
  }
}
