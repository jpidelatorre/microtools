import { Component, computed, inject, input, output, signal } from '@angular/core';
import {
  AppTheme,
  CommandDefinition,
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

  protected readonly theme = this.themeService.theme;
  protected readonly reducedMotion = this.themeService.reducedMotion;
  protected readonly uiFont = this.themeService.uiFont;
  protected readonly editorFont = this.themeService.editorFont;

  /** Search query for shortcuts filter */
  readonly shortcutQuery = signal<string>('');

  /** Status feedback when storage is cleared */
  readonly storageCleared = signal<boolean>(false);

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
      const matchHotkey = cmd.defaultHotkey?.toLowerCase().includes(q) ?? false;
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

  async clearAllStorage(): Promise<void> {
    try {
      await this.storage.clearHistory();
      this.storageCleared.set(true);
      setTimeout(() => this.storageCleared.set(false), 3000);
    } catch (e) {
      console.warn('Failed to clear storage:', e);
    }
  }
}
