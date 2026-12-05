import { Component, computed, inject, input, signal } from '@angular/core';
import { ActionCatalogService, CommandDefinition, HotkeyRegistryService } from '@microtools/core';
import { ShortcutRebindDialog } from './shortcut-rebind-dialog';

@Component({
  selector: 'microtools-shortcuts-view',
  imports: [ShortcutRebindDialog],
  templateUrl: './shortcuts-view.html',
  styleUrls: ['./system-view-shared.css', './shortcuts-view.css'],
})
export class ShortcutsView {
  private readonly actionCatalog = inject(ActionCatalogService);
  readonly hotkeyRegistry = inject(HotkeyRegistryService);

  /** Available commands list */
  readonly commands = input<CommandDefinition[]>([]);

  /** Search query for shortcuts filter */
  readonly shortcutQuery = signal<string>('');

  /** Currently selected command being rebound */
  readonly editingCommand = signal<CommandDefinition | null>(null);

  /** Initial chord when opening the rebind dialog */
  readonly initialRebindChord = computed<string>(() => {
    const cmd = this.editingCommand();
    return cmd ? this.getActiveHotkey(cmd) || '' : '';
  });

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

  getActiveHotkey(cmd: CommandDefinition): string | undefined {
    return this.actionCatalog.getHotkeyForCommand(cmd.id) ?? cmd.defaultHotkey;
  }

  isCustomized(cmdId: string): boolean {
    return this.hotkeyRegistry.isCustomized(cmdId);
  }

  openRebind(cmd: CommandDefinition): void {
    this.editingCommand.set(cmd);
  }

  closeRebind(): void {
    this.editingCommand.set(null);
  }

  saveRebind(chord: string): void {
    const cmd = this.editingCommand();
    if (cmd && chord) {
      this.hotkeyRegistry.setCustomKeybinding(cmd.id, chord);
      this.closeRebind();
    }
  }

  resetRebind(cmdId: string): void {
    this.hotkeyRegistry.resetKeybinding(cmdId);
  }

  resetAllRebinds(): void {
    this.hotkeyRegistry.resetAllKeybindings();
  }
}
