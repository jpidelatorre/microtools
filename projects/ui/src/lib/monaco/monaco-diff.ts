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
import { LayoutService, ThemeService } from '@microtools/core';
import type * as MonacoType from 'monaco-editor';
import { DiffMetrics, computeDiffMetrics } from './diff-metrics';
import { getAdaptiveMonacoOptions } from './monaco-config';
import { observeMonacoResize } from './monaco-layout';
import { loadMonaco } from './monaco-loader';
import { MonacoShell } from './monaco-shell';
import { toMonacoTheme } from './monaco-theme';

export type { DiffMetrics };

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

  /** Native fallback mode (e.g. testing / low-resource / mobile) */
  readonly useNativeFallback = model<boolean>(false);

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
  private readonly platformId = inject(PLATFORM_ID);
  private readonly layoutService = inject(LayoutService);
  private readonly themeService = inject(ThemeService);
  protected readonly isMobile = this.layoutService.isMobile;

  readonly diffContainer = viewChild<ElementRef<HTMLDivElement>>('diffContainer');
  private readonly diffEditorInstance = signal<MonacoType.editor.IStandaloneDiffEditor | null>(null);
  private readonly originalModel = signal<MonacoType.editor.ITextModel | null>(null);
  private readonly modifiedModel = signal<MonacoType.editor.ITextModel | null>(null);
  private monacoApi: typeof MonacoType | null = null;
  private disposables: Array<{ dispose: () => void }> = [];
  private initPromise: Promise<void> | null = null;
  private destroyed = false;
  private mountToken = 0;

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
      const orig = this.original();
      const origModel = this.originalModel();
      if (origModel && origModel.getValue() !== orig) {
        origModel.setValue(orig ?? '');
      }
    });

    effect(() => {
      const mod = this.modified();
      const modModel = this.modifiedModel();
      if (modModel && modModel.getValue() !== mod) {
        modModel.setValue(mod ?? '');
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
        this.monacoApi = await loadMonaco();
        if (this.destroyed || this.useNativeFallback() || token !== this.mountToken) {
          return;
        }

        const theme = toMonacoTheme(this.themeService.effectiveTheme());
        const options = getAdaptiveMonacoOptions({
          isMobile: this.isMobile(),
          language: this.language(),
          readOnly: this.readOnly(),
          theme,
        });

        const editor = this.monacoApi.editor.createDiffEditor(container, {
          ...options,
          renderSideBySide: this.renderSideBySide() && !this.isMobile(),
          readOnly: this.readOnly(),
          originalEditable: !this.readOnly(),
          ignoreTrimWhitespace: this.ignoreTrimWhitespace(),
          enableSplitViewResizing: true,
          automaticLayout: false,
        });
        this.diffEditorInstance.set(editor);

        const origModel = this.monacoApi.editor.createModel(this.original(), this.language());
        const modModel = this.monacoApi.editor.createModel(this.modified(), this.language());
        this.originalModel.set(origModel);
        this.modifiedModel.set(modModel);

        editor.setModel({
          original: origModel,
          modified: modModel,
        });

        this.disposables.push(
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
          editor.onDidUpdateDiff(() => {
            this.updateDiffMetrics();
          })
        );

        this.updateDiffMetrics();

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

  private cleanupMonaco(): void {
    this.mountToken++;
    this.initPromise = null;

    for (const disposable of this.disposables) {
      disposable.dispose();
    }
    this.disposables = [];

    const editor = this.diffEditorInstance();
    if (editor) {
      editor.dispose();
      this.diffEditorInstance.set(null);
    }

    const origModel = this.originalModel();
    if (origModel) {
      origModel.dispose();
      this.originalModel.set(null);
    }

    const modModel = this.modifiedModel();
    if (modModel) {
      modModel.dispose();
      this.modifiedModel.set(null);
    }
  }
}
