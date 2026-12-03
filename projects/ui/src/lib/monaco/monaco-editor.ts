import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  afterRenderEffect,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { LayoutService, ThemeService } from '@microtools/core';
import type * as MonacoType from 'monaco-editor';
import { getAdaptiveMonacoOptions } from './monaco-config';
import { observeMonacoResize } from './monaco-layout';
import { MonacoLoaderService } from './monaco-loader';
import { MonacoShell } from './monaco-shell';
import { toMonacoTheme } from './monaco-theme';

@Component({
  selector: 'microtools-monaco-editor',
  imports: [MonacoShell],
  templateUrl: './monaco-editor.html',
  styleUrl: './monaco-editor.css',
})
export class MonacoEditor {
  readonly value = model<string>('');
  readonly language = input<string>('plaintext');
  readonly readOnly = input<boolean>(false);
  readonly placeholder = input<string>('');
  readonly ariaLabel = input<string>('Code and text editor');
  readonly useNativeFallback = model<boolean>(false);

  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly layoutService = inject(LayoutService);
  private readonly themeService = inject(ThemeService);
  private readonly monacoLoader = inject(MonacoLoaderService);
  private readonly isMobile = this.layoutService.isMobile;

  readonly editorContainer = viewChild<ElementRef<HTMLDivElement>>('editorContainer');
  private readonly editorInstance = signal<MonacoType.editor.IStandaloneCodeEditor | null>(null);
  private pendingViewState: MonacoType.editor.ICodeEditorViewState | null = null;
  private monacoApi: typeof MonacoType | null = null;
  private disposables: Array<{ dispose: () => void }> = [];
  private initPromise: Promise<void> | null = null;
  private destroyed = false;
  private mountToken = 0;
  private appliedFontFamily: string | null = null;
  private appliedLetterSpacing: number | null = null;

  constructor() {
    if (!isPlatformBrowser(this.platformId)) {
      this.useNativeFallback.set(true);
    }

    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      this.cleanupMonaco();
    });

    afterRenderEffect(() => {
      const fallback = this.useNativeFallback();
      const container = this.editorContainer()?.nativeElement;

      if (fallback) {
        untracked(() => this.cleanupMonaco());
        return;
      }

      if (container) {
        untracked(() => {
          void this.initMonaco();
        });
      }
    });

    effect(() => {
      const val = this.value();
      const editor = this.editorInstance();
      if (editor && editor.getValue() !== val) {
        editor.setValue(val ?? '');
      }
    });

    effect(() => {
      const lang = this.language();
      const editor = this.editorInstance();
      if (editor && this.monacoApi) {
        const textModel = editor.getModel();
        if (textModel) {
          this.monacoApi.editor.setModelLanguage(textModel, lang);
        }
      }
    });

    effect(() => {
      const isReadOnly = this.readOnly();
      const theme = toMonacoTheme(this.themeService.effectiveTheme());
      const ariaLabel = this.ariaLabel();
      const editor = this.editorInstance();
      if (editor && this.monacoApi) {
        editor.updateOptions({
          readOnly: isReadOnly,
          theme,
          ariaLabel,
        });
      }
    });

    effect(() => {
      const font = this.themeService.editorFont();
      const editor = this.editorInstance();
      if (editor && this.monacoApi) {
        editor.updateOptions({
          fontFamily: font.family,
          fontSize: font.size,
          letterSpacing: font.letterSpacing,
        });
        const fontMetricsChanged =
          this.appliedFontFamily !== null &&
          (this.appliedFontFamily !== font.family ||
            this.appliedLetterSpacing !== font.letterSpacing);
        this.appliedFontFamily = font.family;
        this.appliedLetterSpacing = font.letterSpacing;
        if (fontMetricsChanged) {
          this.monacoApi.editor.remeasureFonts();
          this.monacoLoader.remeasureWhenFontLoaded?.(this.monacoApi, font.size, font.family);
        }
      }
    });
  }

  async initMonaco(): Promise<void> {
    if (this.initPromise) {
      return this.initPromise;
    }

    const container = this.editorContainer()?.nativeElement;
    if (!container || this.editorInstance() || this.destroyed || this.useNativeFallback()) {
      return;
    }

    const token = this.mountToken;
    this.initPromise = (async () => {
      try {
        this.monacoApi = await this.monacoLoader.loadMonaco();
        if (this.destroyed || this.useNativeFallback() || token !== this.mountToken) {
          return;
        }

        const theme = toMonacoTheme(this.themeService.effectiveTheme());
        const font = this.themeService.editorFont();
        this.appliedFontFamily = font.family;
        this.appliedLetterSpacing = font.letterSpacing;
        const options = getAdaptiveMonacoOptions({
          isMobile: this.isMobile(),
          language: this.language(),
          readOnly: this.readOnly(),
          theme,
        });

        const editor = this.monacoApi.editor.create(container, {
          ...options,
          fontFamily: font.family,
          fontSize: font.size,
          letterSpacing: font.letterSpacing,
          ariaLabel: this.ariaLabel(),
          value: this.value(),
          automaticLayout: false,
        });
        this.editorInstance.set(editor);
        this.monacoLoader.remeasureWhenFontLoaded?.(this.monacoApi, font.size, font.family);
        if (this.pendingViewState) {
          editor.restoreViewState(this.pendingViewState);
          this.pendingViewState = null;
        }

        this.disposables.push(
          editor.onDidChangeModelContent(() => {
            const currentVal = editor.getValue();
            if (currentVal !== this.value()) {
              this.value.set(currentVal);
            }
          }),
        );

        const stopResize = observeMonacoResize(container, (size) => {
          this.editorInstance()?.layout(size);
        });
        this.disposables.push({ dispose: stopResize });
      } catch (e) {
        if (!this.destroyed && token === this.mountToken) {
          console.warn('Monaco editor initialization failed, falling back to native textarea:', e);
          this.useNativeFallback.set(true);
        }
      } finally {
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  toggleFallback(): void {
    this.useNativeFallback.update((current) => !current);
  }

  saveViewState(): MonacoType.editor.ICodeEditorViewState | null {
    return this.editorInstance()?.saveViewState() ?? null;
  }

  restoreViewState(state: MonacoType.editor.ICodeEditorViewState | null | undefined): void {
    if (!state) return;
    const editor = this.editorInstance();
    if (editor) {
      editor.restoreViewState(state);
    } else {
      this.pendingViewState = state;
    }
  }

  onNativeInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    this.value.set(target.value);
  }

  getAdaptiveOptions() {
    return getAdaptiveMonacoOptions({
      isMobile: this.isMobile(),
      language: this.language(),
      readOnly: this.readOnly(),
    });
  }

  private cleanupMonaco(): void {
    this.mountToken++;
    this.initPromise = null;

    for (const disposable of this.disposables) {
      disposable.dispose();
    }
    this.disposables = [];

    const editor = this.editorInstance();
    if (editor) {
      editor.dispose();
      this.editorInstance.set(null);
    }
  }
}
