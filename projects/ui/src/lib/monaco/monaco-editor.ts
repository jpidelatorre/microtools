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
import { LayoutService, TabStateRegistryService, ThemeService } from '@microtools/core';
import type * as MonacoType from 'monaco-editor';
import { getAdaptiveMonacoOptions } from './monaco-config';
import { observeMonacoResize } from './monaco-layout';
import { MonacoLoaderService } from './monaco-loader';
import {
  acquireRetainedModel,
  applyUndoableModelEdit,
  createMonacoModel,
} from './monaco-model-helpers';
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
  readonly tabId = input<string | null>(null);
  readonly modelSlot = input<string>('input');
  readonly useNativeFallback = model<boolean>(false);

  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly layoutService = inject(LayoutService);
  private readonly themeService = inject(ThemeService);
  private readonly monacoLoader = inject(MonacoLoaderService);
  private readonly tabStateRegistry = inject(TabStateRegistryService);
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
  private attachedTabId: string | null = null;
  private attachedSlot: string | null = null;
  private attachedRetained = false;
  private attachedModel: MonacoType.editor.ITextModel | null = null;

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
      const val = this.value() ?? '';
      const lang = this.language();
      const tabId = this.tabId();
      const slot = this.modelSlot();
      const isReadOnly = this.readOnly();
      const editor = this.editorInstance();
      if (!editor || !this.monacoApi) {
        return;
      }

      const retain = Boolean(tabId && slot && !isReadOnly);
      const keyChanged =
        retain !== this.attachedRetained ||
        (retain && (tabId !== this.attachedTabId || slot !== this.attachedSlot));

      if (keyChanged) {
        untracked(() => {
          this.swapEditorModel(editor, tabId, slot, retain, val, lang);
        });
        return;
      }

      const currentModel = editor.getModel?.() ?? null;
      if (currentModel && typeof currentModel.getValue === 'function') {
        if (currentModel.getValue() !== val) {
          if (retain) {
            applyUndoableModelEdit(currentModel, val, editor);
          } else {
            currentModel.setValue(val);
          }
        }
      } else if (editor.getValue() !== val) {
        editor.setValue(val);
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

        const tabId = this.tabId();
        const slot = this.modelSlot();
        const isReadOnly = this.readOnly();
        const retain = Boolean(tabId && slot && !isReadOnly);
        const textModel =
          retain && tabId
            ? acquireRetainedModel(
                this.tabStateRegistry,
                this.monacoApi,
                tabId,
                slot,
                this.value() ?? '',
                this.language(),
              )
            : createMonacoModel(this.monacoApi, this.value() ?? '', this.language());

        this.attachedTabId = retain ? tabId : null;
        this.attachedSlot = retain ? slot : null;
        this.attachedRetained = retain && textModel !== null;
        this.attachedModel = textModel;

        const createOptions: MonacoType.editor.IStandaloneEditorConstructionOptions = {
          ...options,
          fontFamily: font.family,
          fontSize: font.size,
          letterSpacing: font.letterSpacing,
          ariaLabel: this.ariaLabel(),
          automaticLayout: false,
          ...(textModel ? { model: textModel } : { value: this.value() }),
        };

        const editor = this.monacoApi.editor.create(container, createOptions);
        this.editorInstance.set(editor);
        this.monacoLoader.remeasureWhenFontLoaded?.(this.monacoApi, font.size, font.family);
        if (!isReadOnly) {
          const savedViewState =
            this.pendingViewState ??
            (tabId
              ? (this.tabStateRegistry.getTabState(tabId)?.editorViewState as
                  MonacoType.editor.ICodeEditorViewState | undefined)
              : undefined);
          if (savedViewState) {
            editor.restoreViewState(savedViewState);
            this.pendingViewState = null;
          }
        } else {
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

  private swapEditorModel(
    editor: MonacoType.editor.IStandaloneCodeEditor,
    tabId: string | null,
    slot: string,
    retain: boolean,
    value: string,
    language: string,
  ): void {
    if (!this.monacoApi) return;

    if (this.attachedRetained) {
      editor.setModel?.(null);
    } else if (this.attachedModel) {
      editor.setModel?.(null);
      this.attachedModel.dispose?.();
    }

    const nextModel =
      retain && tabId
        ? acquireRetainedModel(this.tabStateRegistry, this.monacoApi, tabId, slot, value, language)
        : createMonacoModel(this.monacoApi, value, language);

    this.attachedTabId = retain ? tabId : null;
    this.attachedSlot = retain ? slot : null;
    this.attachedRetained = retain && nextModel !== null;
    this.attachedModel = nextModel;

    if (nextModel) {
      editor.setModel?.(nextModel);
    }

    if (retain && tabId) {
      const savedViewState =
        this.pendingViewState ??
        (this.tabStateRegistry.getTabState(tabId)?.editorViewState as
          MonacoType.editor.ICodeEditorViewState | undefined);
      if (savedViewState) {
        editor.restoreViewState(savedViewState);
        this.pendingViewState = null;
      }
    }
  }

  private cleanupMonaco(): void {
    this.mountToken++;
    this.initPromise = null;

    const editor = this.editorInstance();
    if (editor && this.attachedRetained && this.attachedTabId) {
      const viewState = editor.saveViewState();
      if (viewState) {
        this.pendingViewState = viewState;
        this.tabStateRegistry.saveTabSnapshot(this.attachedTabId, {
          editorViewState: viewState,
        });
      }
    }

    for (const disposable of this.disposables) {
      disposable.dispose();
    }
    this.disposables = [];

    if (editor) {
      if (this.attachedRetained) {
        editor.setModel?.(null);
      }
      editor.dispose();
      if (!this.attachedRetained && this.attachedModel) {
        this.attachedModel.dispose?.();
      }
      this.editorInstance.set(null);
    }

    this.attachedTabId = null;
    this.attachedSlot = null;
    this.attachedRetained = false;
    this.attachedModel = null;
  }
}
