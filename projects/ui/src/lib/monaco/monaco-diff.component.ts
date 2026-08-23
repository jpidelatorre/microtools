import {
  Component,
  ElementRef,
  inject,
  input,
  model,
  signal,
  output,
  OnDestroy,
  OnInit,
  viewChild,
  effect,
  afterNextRender,
} from '@angular/core';
import { LayoutService, ThemeService } from '@microtools/core';
import type * as MonacoType from 'monaco-editor';
import { getAdaptiveMonacoOptions } from './monaco-config';
import { loadMonaco } from './monaco-loader';

export interface DiffMetrics {
  added: number;
  removed: number;
  changesCount: number;
  currentIndex: number;
}

@Component({
  selector: 'microtools-monaco-diff',
  template: `
    <div class="diff-wrapper" [class.native-mode]="useNativeFallback()">
      <div class="diff-toolbar">
        <span class="diff-lang-badge">{{ language() }} Diff</span>
        <button
          type="button"
          class="fallback-toggle-btn"
          (click)="toggleFallback()"
          [attr.aria-label]="
            useNativeFallback() ? 'Switch to Monaco Diff' : 'Switch to Side-by-Side Text'
          "
        >
          {{ useNativeFallback() ? '📝 Monaco Diff' : '📄 Plain Text' }}
        </button>
      </div>

      @if (useNativeFallback()) {
        <div class="native-diff-grid">
          <div class="native-diff-pane">
            <div class="diff-pane-label">Original</div>
            <textarea
              class="native-textarea"
              [value]="original()"
              [readonly]="readOnly()"
              (input)="onOriginalInput($event)"
              aria-label="Original text"
            ></textarea>
          </div>
          <div class="native-diff-pane">
            <div class="diff-pane-label">Modified</div>
            <textarea
              class="native-textarea"
              [value]="modified()"
              [readonly]="readOnly()"
              (input)="onModifiedInput($event)"
              aria-label="Modified text"
            ></textarea>
          </div>
        </div>
      } @else {
        <div #diffContainer class="monaco-diff-container" role="region" aria-label="Monaco Diff Editor"></div>
      }
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
      min-height: 250px;
      min-width: 0;
      max-width: 100%;
      overflow: hidden;
    }

    .diff-wrapper {
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
      min-width: 0;
      max-width: 100%;
      background: #1e1e1e;
      border-radius: 0.5rem;
      overflow: hidden;
      border: 1px solid rgba(255, 255, 255, 0.08);
    }

    .diff-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.3rem 0.6rem;
      background: rgba(15, 23, 42, 0.6);
      border-bottom: 1px solid rgba(255, 255, 255, 0.05);
      flex-shrink: 0;
    }

    .diff-lang-badge {
      font-size: 0.7rem;
      text-transform: uppercase;
      font-weight: 700;
      color: #94a3b8;
      letter-spacing: 0.05em;
    }

    .fallback-toggle-btn {
      background: transparent;
      border: 1px solid rgba(255, 255, 255, 0.1);
      color: #cbd5e1;
      font-size: 0.7rem;
      padding: 0.15rem 0.4rem;
      border-radius: 0.25rem;
      cursor: pointer;
    }

    .fallback-toggle-btn:hover {
      background: rgba(255, 255, 255, 0.05);
      border-color: #38bdf8;
      color: #38bdf8;
    }

    .monaco-diff-container {
      flex: 1;
      width: 100%;
      height: 100%;
      min-height: 200px;
      min-width: 0;
      max-width: 100%;
      overflow: hidden;
      position: relative;
    }

    .native-diff-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      flex: 1;
      height: 100%;
      width: 100%;
      min-width: 0;
      gap: 1px;
      background: rgba(255, 255, 255, 0.08);
      overflow: hidden;
    }

    .native-diff-pane {
      display: flex;
      flex-direction: column;
      background: #0f172a;
      height: 100%;
      min-width: 0;
      overflow: hidden;
    }

    .diff-pane-label {
      padding: 0.2rem 0.5rem;
      font-size: 0.7rem;
      color: #64748b;
      font-weight: 600;
      background: rgba(15, 23, 42, 0.8);
      border-bottom: 1px solid rgba(255, 255, 255, 0.05);
    }

    .native-textarea {
      flex: 1;
      width: 100%;
      min-width: 0;
      padding: 0.5rem;
      background: transparent;
      color: #f8fafc;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 13px;
      line-height: 1.5;
      border: none;
      outline: none;
      resize: none;
      box-sizing: border-box;
    }
  `,
})
export class MonacoDiffComponent implements OnInit, OnDestroy {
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

  /** Whether scrolling is synchronized across original and modified views */
  readonly syncScroll = input<boolean>(true);

  /** Read-only mode override (defaults to false for bidirectional editing) */
  readonly readOnly = input<boolean>(false);

  /** Native fallback mode (e.g. testing / low-resource / mobile) */
  readonly useNativeFallback = model<boolean>(false);

  /** Computed line changes from Monaco diff engine */
  readonly lineChanges = signal<MonacoType.editor.ILineChange[]>([]);

  /** Aggregated diff metrics (added, removed, count, current index) */
  readonly diffMetrics = signal<DiffMetrics>({
    added: 0,
    removed: 0,
    changesCount: 0,
    currentIndex: 0,
  });

  /** Output event emitted when diff metrics are recomputed */
  readonly diffMetricsChange = output<DiffMetrics>();

  private readonly layoutService = inject(LayoutService);
  private readonly themeService = inject(ThemeService);
  protected readonly isMobile = this.layoutService.isMobile;

  readonly diffContainer = viewChild<ElementRef<HTMLDivElement>>('diffContainer');
  private readonly diffEditorInstance = signal<MonacoType.editor.IStandaloneDiffEditor | null>(null);
  private readonly originalModel = signal<MonacoType.editor.ITextModel | null>(null);
  private readonly modifiedModel = signal<MonacoType.editor.ITextModel | null>(null);
  private diffNavigator: any = null;
  private monacoApi: typeof MonacoType | null = null;
  private resizeObserver?: ResizeObserver;
  private resizeRafId?: number;
  private disposables: Array<{ dispose: () => void }> = [];

  constructor() {
    afterNextRender(() => {
      if (!this.useNativeFallback()) {
        this.initDiffMonaco();
      }
    });

    // Reactive effect for models content updates from input signals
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

    // Reactive effect for language updates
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

    // Reactive effect for theme updates
    effect(() => {
      const theme = this.themeService.effectiveTheme();
      if (this.monacoApi) {
        this.monacoApi.editor.setTheme(
          theme === 'vs-light' ? 'vs' : theme === 'hc-black' ? 'hc-black' : 'vs-dark'
        );
      }
    });

    // Reactive effect for diff editor options (side-by-side, whitespace, readOnly, syncScroll)
    effect(() => {
      const diffEditor = this.diffEditorInstance();
      const sideBySide = this.renderSideBySide() && !this.isMobile();
      const ignoreTrim = this.ignoreTrimWhitespace();
      const readOnly = this.readOnly();
      const _sync = this.syncScroll();

      if (diffEditor) {
        diffEditor.updateOptions({
          renderSideBySide: sideBySide,
          ignoreTrimWhitespace: ignoreTrim,
          readOnly: readOnly,
          originalEditable: !readOnly,
          enableSplitViewResizing: true,
        });
      }
    });
  }

  ngOnInit(): void {
    if (typeof window === 'undefined') {
      this.useNativeFallback.set(true);
    }
  }

  async initDiffMonaco(): Promise<void> {
    const container = this.diffContainer()?.nativeElement;
    if (!container || this.diffEditorInstance()) return;

    try {
      this.monacoApi = await loadMonaco();
      const theme = this.themeService.effectiveTheme();
      const options = getAdaptiveMonacoOptions({
        isMobile: this.isMobile(),
        language: this.language(),
        readOnly: this.readOnly(),
        theme: theme === 'vs-light' ? 'vs' : theme === 'hc-black' ? 'hc-black' : 'vs-dark',
      });

      const editor = this.monacoApi.editor.createDiffEditor(container, {
        ...options,
        renderSideBySide: this.renderSideBySide() && !this.isMobile(),
        readOnly: this.readOnly(),
        originalEditable: !this.readOnly(),
        ignoreTrimWhitespace: this.ignoreTrimWhitespace(),
        enableSplitViewResizing: true,
        automaticLayout: false, // Managed manually via throttled ResizeObserver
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

      // Bidirectional updates: Model changes -> Component signals
      const origSub = origModel.onDidChangeContent(() => {
        const val = origModel.getValue();
        if (this.original() !== val) {
          this.original.set(val);
        }
      });
      this.disposables.push(origSub);

      const modSub = modModel.onDidChangeContent(() => {
        const val = modModel.getValue();
        if (this.modified() !== val) {
          this.modified.set(val);
        }
      });
      this.disposables.push(modSub);

      // Diff Navigator instantiation
      if (typeof (this.monacoApi.editor as any).createDiffNavigator === 'function') {
        this.diffNavigator = (this.monacoApi.editor as any).createDiffNavigator(
          editor,
          {
            followsCaret: true,
            ignoreCharChanges: false,
          }
        );
      }

      // Diff calculation listener
      const diffSub = editor.onDidUpdateDiff(() => {
        this.updateDiffMetrics();
      });
      this.disposables.push(diffSub);

      // Initial metrics calculation
      this.updateDiffMetrics();

      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => {
          if (this.resizeRafId) {
            cancelAnimationFrame(this.resizeRafId);
          }
          this.resizeRafId = requestAnimationFrame(() => {
            const currentEditor = this.diffEditorInstance();
            if (currentEditor && container) {
              const width = container.clientWidth;
              const height = container.clientHeight;
              if (width > 0 && height > 0) {
                currentEditor.layout({ width, height });
              }
            }
          });
        });
        this.resizeObserver.observe(container);
      }
    } catch (e) {
      console.warn('Monaco diff editor initialization failed, falling back to plain text:', e);
      this.useNativeFallback.set(true);
    }
  }

  private updateDiffMetrics(): void {
    const editor = this.diffEditorInstance();
    if (!editor) return;
    const changes = editor.getLineChanges() ?? [];
    this.lineChanges.set(changes);

    let added = 0;
    let removed = 0;
    for (const change of changes) {
      if (
        change.originalEndLineNumber >= change.originalStartLineNumber &&
        change.originalStartLineNumber > 0
      ) {
        removed += change.originalEndLineNumber - change.originalStartLineNumber + 1;
      }
      if (
        change.modifiedEndLineNumber >= change.modifiedStartLineNumber &&
        change.modifiedStartLineNumber > 0
      ) {
        added += change.modifiedEndLineNumber - change.modifiedStartLineNumber + 1;
      }
    }

    const metrics: DiffMetrics = {
      added,
      removed,
      changesCount: changes.length,
      currentIndex: 0,
    };
    this.diffMetrics.set(metrics);
    this.diffMetricsChange.emit(metrics);
  }

  onOriginalInput(event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    this.original.set(value);
  }

  onModifiedInput(event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    this.modified.set(value);
  }

  nextChange(): void {
    const editor = this.diffEditorInstance();
    if (this.diffNavigator && typeof this.diffNavigator.next === 'function') {
      this.diffNavigator.next();
    } else if (editor && typeof editor.goToDiff === 'function') {
      editor.goToDiff('next');
    }
  }

  prevChange(): void {
    const editor = this.diffEditorInstance();
    if (this.diffNavigator && typeof this.diffNavigator.previous === 'function') {
      this.diffNavigator.previous();
    } else if (editor && typeof editor.goToDiff === 'function') {
      editor.goToDiff('previous');
    }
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

  getDiffNavigator(): any {
    return this.diffNavigator;
  }

  toggleFallback(): void {
    const nextFallback = !this.useNativeFallback();
    this.useNativeFallback.set(nextFallback);

    if (!nextFallback) {
      setTimeout(() => {
        this.initDiffMonaco();
      }, 50);
    } else {
      this.cleanupMonaco();
    }
  }

  private cleanupMonaco(): void {
    if (this.resizeRafId) {
      cancelAnimationFrame(this.resizeRafId);
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables = [];

    if (this.diffNavigator && typeof this.diffNavigator.dispose === 'function') {
      this.diffNavigator.dispose();
      this.diffNavigator = null;
    }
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

  ngOnDestroy(): void {
    this.cleanupMonaco();
  }
}
