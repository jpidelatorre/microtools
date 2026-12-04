import { Component, inject, signal } from '@angular/core';
import { AppTheme, ThemeService, WorkspaceSessionService } from '@microtools/core';

@Component({
  selector: 'microtools-settings-view',
  templateUrl: './settings-view.html',
  styleUrls: ['./system-view-shared.css', './settings-view.css'],
})
export class SettingsView {
  protected readonly themeService = inject(ThemeService);
  protected readonly session = inject(WorkspaceSessionService);

  protected readonly theme = this.themeService.theme;
  protected readonly reducedMotion = this.themeService.reducedMotion;
  protected readonly uiFont = this.themeService.uiFont;
  protected readonly editorFont = this.themeService.editorFont;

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
      await this.session.clearRecentHistory();
      this.storageCleared.set(true);
      setTimeout(() => this.storageCleared.set(false), 3000);
    } catch (e) {
      console.warn('Failed to clear storage:', e);
    }
  }
}
