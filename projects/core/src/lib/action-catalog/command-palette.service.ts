import { Injectable, computed, inject, signal } from '@angular/core';
import { fuzzyMatch } from '../fuzzy-search/fuzzy-match';
import { formatHistoryPreview } from '../history-preview';
import { PinnedToolsService } from '../pinned-tools.service';
import { PersistedTabState, StorageService } from '../storage.service';
import { ToolRegistryService } from '../tool-registry.service';
import { WorkspaceSessionService } from '../workspace/workspace-session.service';
import { ActionCatalogService } from './action-catalog.service';

export type CommandPaletteMode = 'tools' | 'commands' | 'shortcuts';

export interface CommandPaletteItem {
  id: string;
  type: 'tool' | 'command' | 'shortcut' | 'history';
  title: string;
  subtitle?: string;
  category?: string;
  hotkey?: string;
  isPinned?: boolean;
  groupLabel?: string;
  historyEntry?: PersistedTabState;
  score: number;
  indices: number[];
}

@Injectable({
  providedIn: 'root',
})
export class CommandPaletteService {
  private readonly toolRegistry = inject(ToolRegistryService);
  private readonly actionCatalog = inject(ActionCatalogService);
  private readonly pinnedTools = inject(PinnedToolsService);
  private readonly storage = inject(StorageService);
  private readonly workspaceSession = inject(WorkspaceSessionService);

  private readonly _isOpen = signal<boolean>(false);
  private readonly _initialQuery = signal<string>('');
  private readonly _query = signal<string>('');
  private readonly _selectedIndex = signal<number>(0);

  /** Whether the Command Palette modal overlay is currently open */
  readonly isOpen = this._isOpen.asReadonly();

  /** Initial query passed when opening the modal */
  readonly initialQuery = this._initialQuery.asReadonly();

  /** Current live search query */
  readonly query = this._query.asReadonly();

  /** Active keyboard selection index */
  readonly selectedIndex = this._selectedIndex.asReadonly();

  /** Palette mode derived from query prefix */
  readonly mode = computed<CommandPaletteMode>(() => {
    const q = this._query();
    if (q.startsWith('>')) return 'commands';
    if (q.startsWith('?')) return 'shortcuts';
    return 'tools';
  });

  /** Placeholder text depending on active mode */
  readonly placeholder = computed<string>(() => {
    switch (this.mode()) {
      case 'commands':
        return 'Type a command name...';
      case 'shortcuts':
        return 'Search keyboard shortcuts...';
      default:
        return 'Type tool name to open, > for commands, ? for shortcuts...';
    }
  });

  /** Reactive filtered items based on current mode and fuzzy search scoring */
  readonly filteredItems = computed<CommandPaletteItem[]>(() => {
    const m = this.mode();
    const rawQuery = this._query();
    const pattern = m === 'tools' ? rawQuery : rawQuery.slice(1).trimStart();

    if (m === 'tools') {
      return this.buildToolItems(pattern);
    }
    if (m === 'commands') {
      return this.buildCommandItems(pattern);
    }
    return this.buildShortcutItems(pattern);
  });

  /** Open the Command Palette with an optional query string */
  open(query = ''): void {
    this._initialQuery.set(query);
    this._query.set(query);
    this._selectedIndex.set(0);
    this._isOpen.set(true);
  }

  /** Open the Command Palette in Commands mode (query starts with '>') */
  openCommands(): void {
    this.open('>');
  }

  /** Open the Command Palette in Shortcuts cheat sheet mode (query starts with '?') */
  openShortcuts(): void {
    this.open('?');
  }

  /** Close the Command Palette modal and reset query/selection state */
  close(): void {
    this._isOpen.set(false);
    this._initialQuery.set('');
    this._query.set('');
    this._selectedIndex.set(0);
  }

  /** Toggle the Command Palette open state */
  toggle(query = ''): void {
    if (this._isOpen()) {
      this.close();
    } else {
      this.open(query);
    }
  }

  /** Update the live query and reset selection to the first item */
  setQuery(value: string): void {
    this._query.set(value);
    this._selectedIndex.set(0);
  }

  /** Set the active selection index */
  setSelectedIndex(index: number): void {
    this._selectedIndex.set(index);
  }

  /** Move keyboard selection by delta, wrapping around filteredItems */
  moveSelection(delta: number): void {
    const count = this.filteredItems().length;
    if (count === 0) return;
    this._selectedIndex.update((i) => (((i + delta) % count) + count) % count);
  }

  /** Dispatch the selected palette item and close the modal */
  selectItem(item: CommandPaletteItem): void {
    if (item.type === 'history' && item.historyEntry) {
      this.workspaceSession.openRecentEntry(item.historyEntry);
    } else if (item.type === 'tool') {
      const toolId = item.id.startsWith('pinned:') ? item.id.slice('pinned:'.length) : item.id;
      this.workspaceSession.selectTool(toolId);
    } else {
      void this.actionCatalog.executeCommand(item.id);
    }
    this.close();
  }

  /** Activate the currently selected item if one exists */
  selectCurrent(): void {
    const selected = this.filteredItems()[this._selectedIndex()];
    if (selected) {
      this.selectItem(selected);
    }
  }

  private buildToolItems(pattern: string): CommandPaletteItem[] {
    const pinnedSet = new Set(this.pinnedTools.pinnedTools());
    const allTools = this.toolRegistry.allTools();

    if (!pattern) {
      const items: CommandPaletteItem[] = [];
      const pinnedTools = allTools.filter((t) => pinnedSet.has(t.id));
      const recent = this.storage.recentHistory().slice(0, 5);
      const hasSections = pinnedTools.length > 0 || recent.length > 0;

      pinnedTools.forEach((tool, idx) => {
        items.push({
          id: `pinned:${tool.id}`,
          type: 'tool',
          title: tool.name,
          subtitle: tool.description,
          category: tool.category,
          isPinned: true,
          groupLabel: idx === 0 ? 'Pinned / Favorites' : undefined,
          score: 0,
          indices: [],
        });
      });

      recent.forEach((entry, idx) => {
        const tool = allTools.find((t) => t.id === entry.toolId);
        items.push({
          id: `history:${entry.tabId}:${idx}:${entry.toolId}`,
          type: 'history',
          title: entry.title || tool?.name || entry.toolId,
          subtitle: formatHistoryPreview(entry, 56, 'Open saved inputs in tab'),
          category: 'History',
          isPinned: pinnedSet.has(entry.toolId),
          groupLabel: idx === 0 ? 'Recent History' : undefined,
          historyEntry: entry,
          score: 0,
          indices: [],
        });
      });

      allTools.forEach((tool, idx) => {
        items.push({
          id: tool.id,
          type: 'tool',
          title: tool.name,
          subtitle: tool.description,
          category: tool.category,
          isPinned: pinnedSet.has(tool.id),
          groupLabel: hasSections && idx === 0 ? 'All Tools' : undefined,
          score: 0,
          indices: [],
        });
      });

      return items;
    }

    const items: CommandPaletteItem[] = [];
    for (const tool of allTools) {
      const titleMatch = fuzzyMatch(pattern, tool.name);
      const tagMatch = tool.tags?.some((t) => fuzzyMatch(pattern, t)) ? 50 : 0;
      const descMatch = fuzzyMatch(pattern, tool.description || '') ? 20 : 0;

      if (titleMatch !== null || tagMatch > 0 || descMatch > 0) {
        const score = (titleMatch?.score ?? 0) + tagMatch + descMatch;
        items.push({
          id: tool.id,
          type: 'tool',
          title: tool.name,
          subtitle: tool.description,
          category: tool.category,
          isPinned: pinnedSet.has(tool.id),
          score,
          indices: titleMatch?.indices ?? [],
        });
      }
    }
    return items.sort((a, b) => b.score - a.score);
  }

  private buildCommandItems(pattern: string): CommandPaletteItem[] {
    const items: CommandPaletteItem[] = [];
    for (const cmd of this.actionCatalog.resolvedCommands()) {
      if (cmd.isEnabled && !cmd.isEnabled()) continue;

      const titleMatch = fuzzyMatch(pattern, cmd.title);
      const catMatch = fuzzyMatch(pattern, cmd.category) ? 30 : 0;

      if (!pattern || titleMatch !== null || catMatch > 0) {
        const score = (titleMatch?.score ?? 0) + catMatch;
        items.push({
          id: cmd.id,
          type: 'command',
          title: cmd.title,
          category: cmd.category,
          hotkey: cmd.hotkey,
          score: pattern ? score : 0,
          indices: titleMatch?.indices ?? [],
        });
      }
    }
    return pattern ? items.sort((a, b) => b.score - a.score) : items;
  }

  private buildShortcutItems(pattern: string): CommandPaletteItem[] {
    const items: CommandPaletteItem[] = [];
    for (const cmd of this.actionCatalog.resolvedCommands()) {
      if (!cmd.hotkey) continue;

      const titleMatch = fuzzyMatch(pattern, cmd.title);
      const hotkeyMatch = fuzzyMatch(pattern, cmd.hotkey) ? 50 : 0;

      if (!pattern || titleMatch !== null || hotkeyMatch > 0) {
        items.push({
          id: cmd.id,
          type: 'shortcut',
          title: cmd.title,
          category: cmd.category,
          hotkey: cmd.hotkey,
          score: (titleMatch?.score ?? 0) + hotkeyMatch,
          indices: titleMatch?.indices ?? [],
        });
      }
    }
    return pattern ? items.sort((a, b) => b.score - a.score) : items;
  }
}
