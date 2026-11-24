import {
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { CommandDefinition, fuzzyMatch, HotkeyRegistryService, ToolHistoryEntry } from '@microtools/core';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';

export interface CommandPaletteItem {
  id: string;
  type: 'tool' | 'command' | 'shortcut' | 'history';
  title: string;
  subtitle?: string;
  category?: string;
  hotkey?: string;
  isPinned?: boolean;
  groupLabel?: string;
  historyEntry?: ToolHistoryEntry;
  score: number;
  indices: number[];
}

@Component({
  selector: 'microtools-command-palette',
  templateUrl: './command-palette.html',
  styleUrl: './command-palette.css',
})
export class CommandPalette {
  private readonly hotkeys = inject(HotkeyRegistryService, { optional: true });

  /** Whether the modal overlay is visible */
  readonly isOpen = input<boolean>(false);

  /** Initial query when opened */
  readonly initialQuery = input<string>('');

  /** Available tools list */
  readonly tools = input<MicrotoolDefinition[]>([]);

  /** Available action catalog commands list */
  readonly commands = input<CommandDefinition[]>([]);

  /** Pinned / favorite tool IDs */
  readonly pinnedToolIds = input<string[]>([]);

  /** Recent cross-tool execution history entries */
  readonly recentHistory = input<ToolHistoryEntry[]>([]);

  /** Emitted when a tool is selected */
  readonly toolSelect = output<string>();

  /** Emitted when a recent history entry is selected */
  readonly historySelect = output<ToolHistoryEntry>();

  /** Emitted when a command is executed */
  readonly commandExecute = output<string>();

  /** Emitted when the modal should close */
  readonly close = output<void>();

  /** Search input element reference */
  private readonly inputRef = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  /** Current query state */
  readonly query = signal<string>('');

  /** Active keyboard selection index */
  readonly selectedIndex = signal<number>(0);

  /** Palette mode derived from prefix */
  readonly mode = computed<'tools' | 'commands' | 'shortcuts'>(() => {
    const q = this.query();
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
    const rawQuery = this.query();
    const pattern = m === 'tools' ? rawQuery : rawQuery.slice(1).trimStart();

    if (m === 'tools') {
      const pinnedSet = new Set(this.pinnedToolIds());
      const allTools = this.tools();

      if (!pattern) {
        const items: CommandPaletteItem[] = [];
        const pinnedTools = allTools.filter((t) => pinnedSet.has(t.id));
        const recent = this.recentHistory().slice(0, 5);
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
            id: `history:${entry.id ?? idx}:${entry.toolId}`,
            type: 'history',
            title: tool?.name ?? entry.toolId,
            subtitle: this.getHistoryPreview(entry),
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

    if (m === 'commands') {
      const items: CommandPaletteItem[] = [];
      for (const cmd of this.commands()) {
        if (cmd.isEnabled && !cmd.isEnabled()) continue;

        const titleMatch = fuzzyMatch(pattern, cmd.title);
        const catMatch = fuzzyMatch(pattern, cmd.category) ? 30 : 0;

        if (!pattern || titleMatch !== null || catMatch > 0) {
          const hotkey = this.hotkeys?.getHotkeyForCommand(cmd.id) ?? cmd.defaultHotkey;
          const score = (titleMatch?.score ?? 0) + catMatch;
          items.push({
            id: cmd.id,
            type: 'command',
            title: cmd.title,
            category: cmd.category,
            hotkey,
            score: pattern ? score : 0,
            indices: titleMatch?.indices ?? [],
          });
        }
      }
      return pattern ? items.sort((a, b) => b.score - a.score) : items;
    }

    // Shortcuts mode ('?')
    const items: CommandPaletteItem[] = [];
    for (const cmd of this.commands()) {
      const hotkey = this.hotkeys?.getHotkeyForCommand(cmd.id) ?? cmd.defaultHotkey;
      if (!hotkey) continue;

      const titleMatch = fuzzyMatch(pattern, cmd.title);
      const hotkeyMatch = fuzzyMatch(pattern, hotkey) ? 50 : 0;

      if (!pattern || titleMatch !== null || hotkeyMatch > 0) {
        items.push({
          id: cmd.id,
          type: 'shortcut',
          title: cmd.title,
          category: cmd.category,
          hotkey,
          score: (titleMatch?.score ?? 0) + hotkeyMatch,
          indices: titleMatch?.indices ?? [],
        });
      }
    }
    return pattern ? items.sort((a, b) => b.score - a.score) : items;
  });

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        this.query.set(this.initialQuery());
        this.selectedIndex.set(0);
        setTimeout(() => {
          this.inputRef()?.nativeElement.focus();
          this.inputRef()?.nativeElement.select();
        }, 0);
      }
    });
  }

  onInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.query.set(value);
    this.selectedIndex.set(0);
  }

  onKeydown(event: KeyboardEvent): void {
    const items = this.filteredItems();

    if (event.key === 'ArrowDown') {
      if (items.length > 0) {
        this.selectedIndex.update((i) => (i + 1) % items.length);
      }
      event.preventDefault();
    } else if (event.key === 'ArrowUp') {
      if (items.length > 0) {
        this.selectedIndex.update((i) => (i - 1 + items.length) % items.length);
      }
      event.preventDefault();
    } else if (event.key === 'Enter') {
      if (items.length > 0) {
        const selected = items[this.selectedIndex()];
        if (selected) {
          this.selectItem(selected);
        }
      }
      event.preventDefault();
    } else if (event.key === 'Escape') {
      this.close.emit();
      event.preventDefault();
    }
  }

  selectItem(item: CommandPaletteItem): void {
    if (item.type === 'history' && item.historyEntry) {
      this.historySelect.emit(item.historyEntry);
    } else if (item.type === 'tool') {
      const toolId = item.id.startsWith('pinned:') ? item.id.slice('pinned:'.length) : item.id;
      this.toolSelect.emit(toolId);
    } else {
      this.commandExecute.emit(item.id);
    }
    this.close.emit();
  }

  private getHistoryPreview(entry: ToolHistoryEntry): string {
    for (const val of Object.values(entry.inputs ?? {})) {
      if (typeof val === 'string' && val.trim().length > 0) {
        const singleLine = val.trim().replace(/\s+/g, ' ');
        return singleLine.length > 56 ? `${singleLine.slice(0, 56)}…` : singleLine;
      }
    }
    return 'Open saved inputs in new tab';
  }

  onBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('palette-backdrop')) {
      this.close.emit();
    }
  }
}
