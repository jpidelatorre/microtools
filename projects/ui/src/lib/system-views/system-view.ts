import { Component, computed, inject, input, output, signal } from '@angular/core';
import {
  AppTheme,
  CommandDefinition,
  HotkeyRegistryService,
  StorageService,
  SystemViewType,
  ThemeService,
  getToolIcon,
} from '@microtools/core';

@Component({
  selector: 'microtools-system-view',
  templateUrl: './system-view.html',
  styleUrl: './system-view.css',
})
export class SystemView {
  getToolIcon = getToolIcon;

  /** Active system view subview ('settings' | 'about' | 'docs' | 'shortcuts') */
  readonly view = input.required<SystemViewType>();

  /** Available commands list for Shortcuts view */
  readonly commands = input<CommandDefinition[]>([]);

  /** Emitted when a tool link in Docs / Welcome is clicked */
  readonly openTool = output<string>();

  protected readonly themeService = inject(ThemeService);
  protected readonly storage = inject(StorageService);
  readonly hotkeyRegistry = inject(HotkeyRegistryService);

  protected readonly theme = this.themeService.theme;
  protected readonly reducedMotion = this.themeService.reducedMotion;
  protected readonly uiFont = this.themeService.uiFont;
  protected readonly editorFont = this.themeService.editorFont;

  /** Search query for shortcuts filter */
  readonly shortcutQuery = signal<string>('');

  /** Status feedback when storage is cleared */
  readonly storageCleared = signal<boolean>(false);

  /** Currently selected command being rebound */
  readonly editingCommand = signal<CommandDefinition | null>(null);

  /** Currently captured key chord in rebind dialog */
  readonly recordedChord = signal<string>('');

  /** Detected conflict for the captured chord */
  readonly conflictCommand = computed<CommandDefinition | undefined>(() => {
    const chord = this.recordedChord();
    const cmd = this.editingCommand();
    if (!chord || !cmd) return undefined;
    return this.hotkeyRegistry.findConflict(chord, cmd.id);
  });

  readonly uiFontOptions = [
    'Inter, system-ui, sans-serif',
    'Roboto, sans-serif',
    'Outfit, sans-serif',
    'system-ui, -apple-system, sans-serif',
  ];

  readonly editorFontOptions = [
    'Roboto Mono, monospace',
    'JetBrains Mono, monospace',
    'Fira Code, monospace',
    'Source Code Pro, monospace',
    'ui-monospace, monospace',
  ];

  readonly filteredCommands = computed<CommandDefinition[]>(() => {
    const q = this.shortcutQuery().trim().toLowerCase();
    const all = this.commands();
    if (!q) return all;

    return all.filter((cmd) => {
      const matchTitle = cmd.title.toLowerCase().includes(q);
      const matchCategory = cmd.category.toLowerCase().includes(q);
      const activeHotkey = this.getActiveHotkey(cmd);
      const matchHotkey = activeHotkey?.toLowerCase().includes(q) ?? false;
      const matchId = cmd.id.toLowerCase().includes(q);
      return matchTitle || matchCategory || matchHotkey || matchId;
    });
  });

  setTheme(theme: AppTheme): void {
    this.themeService.setTheme(theme);
  }

  toggleReducedMotion(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.themeService.setReducedMotion(checked);
  }

  onFontFamilyChange(type: 'ui' | 'editor', family: string): void {
    if (type === 'ui') {
      this.themeService.setUiFont({ ...this.uiFont(), family });
    } else {
      this.themeService.setEditorFont({ ...this.editorFont(), family });
    }
  }

  onFontSizeChange(type: 'ui' | 'editor', size: number): void {
    if (type === 'ui') {
      this.themeService.setUiFont({ ...this.uiFont(), size });
    } else {
      this.themeService.setEditorFont({ ...this.editorFont(), size });
    }
  }

  onLetterSpacingChange(type: 'ui' | 'editor', letterSpacing: number): void {
    const clamped = Math.max(-1, Math.min(3, Number.isFinite(letterSpacing) ? letterSpacing : 0));
    if (type === 'ui') {
      this.themeService.setUiFont({ ...this.uiFont(), letterSpacing: clamped });
    } else {
      this.themeService.setEditorFont({ ...this.editorFont(), letterSpacing: clamped });
    }
  }

  async clearAllStorage(): Promise<void> {
    try {
      await this.storage.clearHistory();
      this.storageCleared.set(true);
      setTimeout(() => this.storageCleared.set(false), 3000);
    } catch (e) {
      console.warn('Failed to clear storage:', e);
    }
  }

  getActiveHotkey(cmd: CommandDefinition): string | undefined {
    return this.hotkeyRegistry.getActiveHotkey(cmd);
  }

  isCustomized(cmdId: string): boolean {
    return this.hotkeyRegistry.isCustomized(cmdId);
  }

  openRebind(cmd: CommandDefinition): void {
    this.editingCommand.set(cmd);
    this.recordedChord.set(this.getActiveHotkey(cmd) || '');
  }

  closeRebind(): void {
    this.editingCommand.set(null);
    this.recordedChord.set('');
  }

  onRecordKeydown(event: KeyboardEvent): void {
    event.preventDefault();
    event.stopPropagation();

    if (event.key === 'Escape') {
      this.closeRebind();
      return;
    }

    if (event.key === 'Enter') {
      if (this.recordedChord()) {
        this.saveRebind();
      }
      return;
    }

    const chord = this.hotkeyRegistry.eventToChord(event);
    if (chord && chord !== 'Mod' && chord !== 'Shift' && chord !== 'Alt' && chord !== 'Ctrl') {
      this.recordedChord.set(chord);
    }
  }

  saveRebind(): void {
    const cmd = this.editingCommand();
    const chord = this.recordedChord();
    if (cmd && chord) {
      this.hotkeyRegistry.setCustomKeybinding(cmd.id, chord);
      this.closeRebind();
    }
  }

  resetRebind(cmdId: string): void {
    this.hotkeyRegistry.resetKeybinding(cmdId);
    if (this.editingCommand()?.id === cmdId) {
      const cmd = this.editingCommand()!;
      this.recordedChord.set(cmd.defaultHotkey || '');
    }
  }

  resetAllRebinds(): void {
    this.hotkeyRegistry.resetAllKeybindings();
  }
}
