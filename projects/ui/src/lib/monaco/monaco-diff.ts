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
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { LayoutService, TabStateRegistryService, ThemeService } from '@microtools/core';
import type * as MonacoType from 'monaco-editor';
import { DiffMetrics, computeDiffMetrics } from './diff-metrics';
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

export type { DiffMetrics };

export interface MonacoDiffViewState {
  original: MonacoType.editor.ICodeEditorViewState | null;
  modified: MonacoType.editor.ICodeEditorViewState | null;
}

@Component({
  selector: 'microtools-monaco-diff',
  imports: [MonacoShell],
  templateUrl: './monaco-diff.html',
  styleUrl: './monaco-diff.css',
})
export class MonacoDiff {
  /** Original (left) text model content */
  readonly original = model<string>('');

  /** Modified (right) text model content */
  readonly modified = model<string>('');

  /** Editor syntax language */
  readonly language = input<string>('plaintext');

  /** Comparison mode: true for side-by-side, false for unified inline */
  readonly renderSideBySide = input<boolean>(true);

  /** Whether to ignore trailing/leading whitespace differences */
  readonly ignoreTrimWhitespace = input<boolean>(true);

  /** Read-only mode override (defaults to false for bidirectional editing) */
  readonly readOnly = input<boolean>(false);

  /** Accessible label for the diff editor region */
  readonly ariaLabel = input<string>('Monaco Diff Editor');

  /** Accessible label for the original pane */
  readonly originalAriaLabel = input<string>('Original text');

  /** Accessible label for the modified pane */
  readonly modifiedAriaLabel = input<string>('Modified text');

  /** Native fallback mode (e.g. testing / low-resource / mobile) */
  readonly useNativeFallback = model<boolean>(false);

  /** Workspace tab ID used to retain raw original/modified models in memory */
  readonly tabId = input<string | null>(null);

  /** Computed line changes from Monaco diff engine */
  readonly lineChanges = signal<MonacoType.editor.ILineChange[]>([]);

  /** Aggregated diff metrics (added, removed, changesCount) */
  readonly diffMetrics = signal<DiffMetrics>({
    added: 0,
    removed: 0,
    changesCount: 0,
  });

  /** Output event emitted when diff metrics are recomputed */
  readonly diffMetricsChange = output<DiffMetrics>();

  private readonly destroyRef = inject(DestroyRef);
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly layoutService = inject(LayoutService);
  private readonly themeService = inject(ThemeService);
  private readonly monacoLoader = inject(MonacoLoaderService);
  private readonly tabStateRegistry = inject(TabStateRegistryService);
  protected readonly isMobile = this.layoutService.isMobile;

  readonly diffContainer = viewChild<ElementRef<HTMLDivElement>>('diffContainer');
  private readonly diffEditorInstance = signal<MonacoType.editor.IStandaloneDiffEditor | null>(
    null,
  );
  private pendingViewState: MonacoDiffViewState | null = null;
  private readonly originalModel = signal<MonacoType.editor.ITextModel | null>(null);
  private readonly modifiedModel = signal<MonacoType.editor.ITextModel | null>(null);
  private monacoApi: typeof MonacoType | null = null;
  private disposables: Array<{ dispose: () => void }> = [];
  private contentDisposables: Array<{ dispose: () => void }> = [];
  private initPromise: Promise<void> | null = null;
  private destroyed = false;
  private mountToken = 0;
  private appliedFontFamily: string | null = null;
  private appliedLetterSpacing: number | null = null;
  private attachedTabId: string | null = null;
  private attachedRetained = false;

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
      const container = this.diffContainer()?.nativeElement;

      if (fallback) {
        untracked(() => this.cleanupMonaco());
        return;
      }

      if (container) {
        untracked(() => {
          void this.initDiffMonaco();
        });
      }
    });

    effect(() => {
      const orig = this.original() ?? '';
      const mod = this.modified() ?? '';
      const lang = this.language();
      const tabId = this.tabId();
      const isReadOnly = this.readOnly();
      const diffEditor = this.diffEditorInstance();
      if (!diffEditor || !this.monacoApi) {
        return;
      }

      const retain = Boolean(tabId && !isReadOnly);
      const modeOrTabChanged =
        retain !== this.attachedRetained || (retain && tabId !== this.attachedTabId);

      if (modeOrTabChanged) {
        untracked(() => {
          this.attachModels(diffEditor, tabId, retain, orig, mod, lang);
        });
        return;
      }

      const origModel = this.originalModel();
      if (origModel && origModel.getValue() !== orig) {
        if (retain) {
          applyUndoableModelEdit(origModel, orig, diffEditor.getOriginalEditor?.());
        } else {
          origModel.setValue(orig);
        }
      }

      const modModel = this.modifiedModel();
      if (modModel && modModel.getValue() !== mod) {
        if (retain) {
          applyUndoableModelEdit(modModel, mod, diffEditor.getModifiedEditor?.());
        } else {
          modModel.setValue(mod);
        }
      }
    });

    effect(() => {
      const lang = this.language();
      const origModel = this.originalModel();
      const modModel = this.modifiedModel();
      if (this.monacoApi) {
        if (origModel) {
          this.monacoApi.editor.setModelLanguage(origModel, lang);
        }
        if (modModel) {
          this.monacoApi.editor.setModelLanguage(modModel, lang);
        }
      }
    });

    effect(() => {
      const theme = toMonacoTheme(this.themeService.effectiveTheme());
      if (this.monacoApi) {
        this.monacoApi.editor.setTheme(theme);
      }
    });

    effect(() => {
      const diffEditor = this.diffEditorInstance();
      const sideBySide = this.renderSideBySide() && !this.isMobile();
      const ignoreTrim = this.ignoreTrimWhitespace();
      const readOnly = this.readOnly();

      if (diffEditor) {
        diffEditor.updateOptions({
          renderSideBySide: sideBySide,
          ignoreTrimWhitespace: ignoreTrim,
          readOnly,
          originalEditable: !readOnly,
          enableSplitViewResizing: true,
        });
        diffEditor.getOriginalEditor?.()?.updateOptions({ ariaLabel: this.originalAriaLabel() });
        diffEditor.getModifiedEditor?.()?.updateOptions({ ariaLabel: this.modifiedAriaLabel() });
      }
    });

    effect(() => {
      const diffEditor = this.diffEditorInstance();
      const origLabel = this.originalAriaLabel();
      const modLabel = this.modifiedAriaLabel();
      if (diffEditor) {
        diffEditor.getOriginalEditor?.()?.updateOptions({ ariaLabel: origLabel });
        diffEditor.getModifiedEditor?.()?.updateOptions({ ariaLabel: modLabel });
      }
    });

    effect(() => {
      const font = this.themeService.editorFont();
      const diffEditor = this.diffEditorInstance();
      if (diffEditor && this.monacoApi) {
        diffEditor.updateOptions({
          fontFamily: font.family,
          fontSize: font.size,
          letterSpacing: font.letterSpacing,
        });
        diffEditor.getOriginalEditor?.()?.updateOptions({ ariaLabel: this.originalAriaLabel() });
        diffEditor.getModifiedEditor?.()?.updateOptions({ ariaLabel: this.modifiedAriaLabel() });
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

  async initDiffMonaco(): Promise<void> {
    if (this.initPromise) {
      return this.initPromise;
    }

    const container = this.diffContainer()?.nativeElement;
    if (!container || this.diffEditorInstance() || this.destroyed || this.useNativeFallback()) {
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

        const editor = this.monacoApi.editor.createDiffEditor(container, {
          ...options,
          fontFamily: font.family,
          fontSize: font.size,
          letterSpacing: font.letterSpacing,
          renderSideBySide: this.renderSideBySide() && !this.isMobile(),
          readOnly: this.readOnly(),
          originalEditable: !this.readOnly(),
          ignoreTrimWhitespace: this.ignoreTrimWhitespace(),
          enableSplitViewResizing: true,
          automaticLayout: false,
        });
        this.diffEditorInstance.set(editor);
        this.monacoLoader.remeasureWhenFontLoaded?.(this.monacoApi, font.size, font.family);
        editor.getOriginalEditor?.()?.updateOptions({ ariaLabel: this.originalAriaLabel() });
        editor.getModifiedEditor?.()?.updateOptions({ ariaLabel: this.modifiedAriaLabel() });

        const tabId = this.tabId();
        const retain = Boolean(tabId && !this.readOnly());
        this.attachModels(
          editor,
          tabId,
          retain,
          this.original() ?? '',
          this.modified() ?? '',
          this.language(),
        );

        this.disposables.push(
          editor.onDidUpdateDiff(() => {
            this.updateDiffMetrics();
            if (this.pendingViewState) {
              this.restoreViewState(this.pendingViewState);
              this.pendingViewState = null;
            }
          }),
        );

        this.updateDiffMetrics();
        if (this.pendingViewState) {
          this.restoreViewState(this.pendingViewState);
          this.pendingViewState = null;
        }

        const stopResize = observeMonacoResize(container, (size) => {
          this.diffEditorInstance()?.layout(size);
        });
        this.disposables.push({ dispose: stopResize });
      } catch (e) {
        if (!this.destroyed && token === this.mountToken) {
          console.warn('Monaco diff editor initialization failed, falling back to plain text:', e);
          this.useNativeFallback.set(true);
        }
      } finally {
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  private updateDiffMetrics(): void {
    const editor = this.diffEditorInstance();
    if (!editor) return;

    const changes = editor.getLineChanges() ?? [];
    this.lineChanges.set(changes);

    const metrics = computeDiffMetrics(changes);
    this.diffMetrics.set(metrics);
    this.diffMetricsChange.emit(metrics);
  }

  onOriginalInput(event: Event): void {
    this.original.set((event.target as HTMLTextAreaElement).value);
  }

  onModifiedInput(event: Event): void {
    this.modified.set((event.target as HTMLTextAreaElement).value);
  }

  nextChange(): void {
    this.diffEditorInstance()?.goToDiff('next');
  }

  prevChange(): void {
    this.diffEditorInstance()?.goToDiff('previous');
  }

  swap(): void {
    const orig = this.original();
    const mod = this.modified();
    this.original.set(mod);
    this.modified.set(orig);
  }

  getDiffEditor(): MonacoType.editor.IStandaloneDiffEditor | null {
    return this.diffEditorInstance();
  }

  toggleFallback(): void {
    this.useNativeFallback.update((current) => !current);
  }

  focus(): void {
    if (this.useNativeFallback()) {
      const textarea = this.elementRef.nativeElement.querySelector(
        'textarea.native-textarea',
      ) as HTMLTextAreaElement | null;
      textarea?.focus();
      return;
    }

    const diffEditor = this.diffEditorInstance();
    if (!diffEditor) {
      return;
    }
    const modifiedEditor = diffEditor.getModifiedEditor?.();
    if (modifiedEditor && typeof modifiedEditor.focus === 'function') {
      modifiedEditor.focus();
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => modifiedEditor.focus());
      }
      return;
    }
    if (typeof diffEditor.focus === 'function') {
      diffEditor.focus();
    }
  }

  saveViewState(): MonacoDiffViewState | null {
    const diffEditor = this.diffEditorInstance();
    if (!diffEditor) {
      return null;
    }
    return {
      original: diffEditor.getOriginalEditor().saveViewState(),
      modified: diffEditor.getModifiedEditor().saveViewState(),
    };
  }

  restoreViewState(state: MonacoDiffViewState | null | undefined): void {
    if (!state) {
      return;
    }
    const diffEditor = this.diffEditorInstance();
    if (!diffEditor) {
      this.pendingViewState = state;
      return;
    }
    if (state.original) {
      diffEditor.getOriginalEditor().restoreViewState(state.original);
    }
    if (state.modified) {
      diffEditor.getModifiedEditor().restoreViewState(state.modified);
    }
  }

  private attachModels(
    diffEditor: MonacoType.editor.IStandaloneDiffEditor,
    tabId: string | null,
    retain: boolean,
    orig: string,
    mod: string,
    language: string,
  ): void {
    if (!this.monacoApi) return;

    for (const d of this.contentDisposables) {
      d.dispose();
    }
    this.contentDisposables = [];

    const prevOrig = this.originalModel();
    const prevMod = this.modifiedModel();
    if (prevOrig || prevMod) {
      diffEditor.setModel?.(null);
      if (!this.attachedRetained) {
        prevOrig?.dispose();
        prevMod?.dispose();
      }
    }

    const origModel =
      retain && tabId
        ? acquireRetainedModel(
            this.tabStateRegistry,
            this.monacoApi,
            tabId,
            'original',
            orig,
            language,
          )
        : createMonacoModel(this.monacoApi, orig, language);
    const modModel =
      retain && tabId
        ? acquireRetainedModel(
            this.tabStateRegistry,
            this.monacoApi,
            tabId,
            'modified',
            mod,
            language,
          )
        : createMonacoModel(this.monacoApi, mod, language);

    this.attachedTabId = retain ? tabId : null;
    this.attachedRetained = retain && origModel !== null && modModel !== null;
    this.originalModel.set(origModel);
    this.modifiedModel.set(modModel);

    if (origModel && modModel) {
      diffEditor.setModel({
        original: origModel,
        modified: modModel,
      });
      diffEditor.getOriginalEditor?.()?.updateOptions({ ariaLabel: this.originalAriaLabel() });
      diffEditor.getModifiedEditor?.()?.updateOptions({ ariaLabel: this.modifiedAriaLabel() });

      this.contentDisposables.push(
        origModel.onDidChangeContent(() => {
          const val = origModel.getValue();
          if (this.original() !== val) {
            this.original.set(val);
          }
        }),
        modModel.onDidChangeContent(() => {
          const val = modModel.getValue();
          if (this.modified() !== val) {
            this.modified.set(val);
          }
        }),
      );
    }

    if (retain && tabId) {
      const saved =
        this.pendingViewState ??
        (this.tabStateRegistry.getTabState(tabId)?.diffEditorViewState as
          MonacoDiffViewState | undefined);
      if (saved) {
        this.restoreViewState(saved);
        this.pendingViewState = null;
      }
    }
  }

  private cleanupMonaco(): void {
    this.mountToken++;
    this.initPromise = null;

    const editor = this.diffEditorInstance();
    if (editor && this.attachedRetained && this.attachedTabId) {
      const viewState = this.saveViewState();
      if (viewState) {
        this.pendingViewState = viewState;
        this.tabStateRegistry.saveTabSnapshot(this.attachedTabId, {
          diffEditorViewState: viewState,
        });
      }
    }

    for (const disposable of this.contentDisposables) {
      disposable.dispose();
    }
    this.contentDisposables = [];

    for (const disposable of this.disposables) {
      disposable.dispose();
    }
    this.disposables = [];

    if (editor) {
      if (this.attachedRetained) {
        editor.setModel?.(null);
      }
      editor.dispose();
      this.diffEditorInstance.set(null);
    }

    const origModel = this.originalModel();
    if (origModel) {
      if (!this.attachedRetained) {
        origModel.dispose();
      }
      this.originalModel.set(null);
    }

    const modModel = this.modifiedModel();
    if (modModel) {
      if (!this.attachedRetained) {
        modModel.dispose();
      }
      this.modifiedModel.set(null);
    }

    this.attachedTabId = null;
    this.attachedRetained = false;
  }
}
