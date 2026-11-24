import { Injectable, inject, signal, computed, effect } from '@angular/core';
import { AppTheme, DEFAULT_USER_SETTINGS, FontConfig, StorageService } from './storage.service';

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private readonly storage = inject(StorageService);

  private readonly _theme = signal<AppTheme>('auto');
  private readonly _reducedMotion = signal<boolean>(false);
  private readonly _uiFont = signal<FontConfig>(DEFAULT_USER_SETTINGS.uiFont);
  private readonly _editorFont = signal<FontConfig>(DEFAULT_USER_SETTINGS.editorFont);

  readonly theme = this._theme.asReadonly();
  readonly reducedMotion = this._reducedMotion.asReadonly();
  readonly uiFont = this._uiFont.asReadonly();
  readonly editorFont = this._editorFont.asReadonly();

  /** Compute effective theme ('vs-dark', 'vs-light', 'hc-black') */
  readonly effectiveTheme = computed<'vs-dark' | 'vs-light' | 'hc-black'>(() => {
    const t = this._theme();
    if (t === 'auto') {
      if (typeof window !== 'undefined' && window.matchMedia) {
        return window.matchMedia('(prefers-color-scheme: light)').matches
          ? 'vs-light'
          : 'vs-dark';
      }
      return 'vs-dark';
    }
    return t;
  });

  constructor() {
    this.loadInitialSettings();

    // Effect to synchronize DOM whenever settings change
    effect(() => {
      this.applyToDom();
    });
  }

  private async loadInitialSettings(): Promise<void> {
    try {
      const settings = await this.storage.getSettings();
      this._theme.set(settings.theme);
      this._reducedMotion.set(settings.reducedMotion);
      this._uiFont.set(settings.uiFont);
      this._editorFont.set(settings.editorFont);
    } catch (e) {
      console.warn('Failed to load initial settings in ThemeService:', e);
    }
  }

  setTheme(theme: AppTheme): void {
    this._theme.set(theme);
    this.storage.saveSettings({ theme });
  }

  setReducedMotion(reduced: boolean): void {
    this._reducedMotion.set(reduced);
    this.storage.saveSettings({ reducedMotion: reduced });
  }

  setUiFont(font: FontConfig): void {
    this._uiFont.set(font);
    this.storage.saveSettings({ uiFont: font });
  }

  setEditorFont(font: FontConfig): void {
    this._editorFont.set(font);
    this.storage.saveSettings({ editorFont: font });
  }

  private applyToDom(): void {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;

    const theme = this.effectiveTheme();
    root.setAttribute('data-theme', theme);

    if (this._reducedMotion()) {
      root.setAttribute('data-reduced-motion', 'true');
    } else {
      root.removeAttribute('data-reduced-motion');
    }

    const ui = this._uiFont();
    root.style.setProperty('--ide-font-ui', ui.family);
    root.style.setProperty('--ide-font-size-ui', `${ui.size}px`);
    root.style.setProperty('--ide-letter-spacing-ui', `${ui.letterSpacing}px`);

    const editor = this._editorFont();
    root.style.setProperty('--ide-font-editor', editor.family);
    root.style.setProperty('--ide-font-size-editor', `${editor.size}px`);
    root.style.setProperty('--ide-letter-spacing-editor', `${editor.letterSpacing}px`);
  }
}
