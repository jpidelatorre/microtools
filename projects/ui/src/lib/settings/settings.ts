import { Component, inject, model } from '@angular/core';
import { AppTheme, ThemeService } from '@microtools/core';

@Component({
  selector: 'microtools-settings',
  templateUrl: './settings.html',
  styleUrl: './settings.css',
})
export class Settings {
  readonly isOpen = model<boolean>(false);

  protected readonly themeService = inject(ThemeService);
  protected readonly theme = this.themeService.theme;
  protected readonly reducedMotion = this.themeService.reducedMotion;
  protected readonly uiFont = this.themeService.uiFont;
  protected readonly editorFont = this.themeService.editorFont;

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
    if (type === 'ui') {
      this.themeService.setUiFont({ ...this.uiFont(), letterSpacing });
    } else {
      this.themeService.setEditorFont({ ...this.editorFont(), letterSpacing });
    }
  }

  close(): void {
    this.isOpen.set(false);
  }
}
