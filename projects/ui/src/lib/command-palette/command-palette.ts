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
import { CommandDefinition, fuzzyMatch, HotkeyRegistryService } from '@microtools/core';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';

export interface CommandPaletteItem {
  id: string;
  type: 'tool' | 'command' | 'shortcut';
  title: string;
  subtitle?: string;
  category?: string;
  hotkey?: string;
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

  /** Emitted when a tool is selected */
  readonly toolSelect = output<string>();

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
      const items: CommandPaletteItem[] = [];
      for (const tool of this.tools()) {
        const titleMatch = fuzzyMatch(pattern, tool.name);
        const tagMatch = tool.tags?.some((t) => fuzzyMatch(pattern, t)) ? 50 : 0;
        const descMatch = fuzzyMatch(pattern, tool.description || '') ? 20 : 0;

        if (!pattern || titleMatch !== null || tagMatch > 0 || descMatch > 0) {
          const score = (titleMatch?.score ?? 0) + tagMatch + descMatch;
          items.push({
            id: tool.id,
            type: 'tool',
            title: tool.name,
            subtitle: tool.description,
            category: tool.category,
            score: pattern ? score : 0,
            indices: titleMatch?.indices ?? [],
          });
        }
      }
      return pattern ? items.sort((a, b) => b.score - a.score) : items;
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
    if (item.type === 'tool') {
      this.toolSelect.emit(item.id);
    } else {
      this.commandExecute.emit(item.id);
    }
    this.close.emit();
  }

  onBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('palette-backdrop')) {
      this.close.emit();
    }
  }
}
