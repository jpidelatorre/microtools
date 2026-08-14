import {
  Component,
  ElementRef,
  inject,
  input,
  model,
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
              readonly
              aria-label="Original text"
            ></textarea>
          </div>
          <div class="native-diff-pane">
            <div class="diff-pane-label">Modified</div>
            <textarea
              class="native-textarea"
              [value]="modified()"
              readonly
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
  readonly original = input<string>('');
  readonly modified = input<string>('');
  readonly language = input<string>('plaintext');
  readonly inlineView = input<boolean>(false);
  readonly useNativeFallback = model<boolean>(false);

  private readonly layoutService = inject(LayoutService);
  private readonly themeService = inject(ThemeService);
  protected readonly isMobile = this.layoutService.isMobile;

  readonly diffContainer = viewChild<ElementRef<HTMLDivElement>>('diffContainer');
  private diffEditorInstance: MonacoType.editor.IStandaloneDiffEditor | null = null;
  private originalModel: MonacoType.editor.ITextModel | null = null;
  private modifiedModel: MonacoType.editor.ITextModel | null = null;
  private monacoApi: typeof MonacoType | null = null;
  private resizeObserver?: ResizeObserver;
  private resizeRafId?: number;

  constructor() {
    afterNextRender(() => {
      if (!this.useNativeFallback()) {
        this.initDiffMonaco();
      }
    });

    // Reactive effect for models content updates
    effect(() => {
      const orig = this.original();
      const mod = this.modified();
      if (this.originalModel && this.originalModel.getValue() !== orig) {
        this.originalModel.setValue(orig ?? '');
      }
      if (this.modifiedModel && this.modifiedModel.getValue() !== mod) {
        this.modifiedModel.setValue(mod ?? '');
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
  }

  ngOnInit(): void {
    if (typeof window === 'undefined') {
      this.useNativeFallback.set(true);
    }
  }

  async initDiffMonaco(): Promise<void> {
    const container = this.diffContainer()?.nativeElement;
    if (!container || this.diffEditorInstance) return;

    try {
      this.monacoApi = await loadMonaco();
      const theme = this.themeService.effectiveTheme();
      const options = getAdaptiveMonacoOptions({
        isMobile: this.isMobile(),
        language: this.language(),
        readOnly: true,
        theme: theme === 'vs-light' ? 'vs' : theme === 'hc-black' ? 'hc-black' : 'vs-dark',
      });

      this.diffEditorInstance = this.monacoApi.editor.createDiffEditor(container, {
        ...options,
        renderSideBySide: !this.inlineView() && !this.isMobile(),
        readOnly: true,
        originalEditable: false,
        automaticLayout: false, // Managed manually via throttled ResizeObserver
      });

      this.originalModel = this.monacoApi.editor.createModel(this.original(), this.language());
      this.modifiedModel = this.monacoApi.editor.createModel(this.modified(), this.language());

      this.diffEditorInstance.setModel({
        original: this.originalModel,
        modified: this.modifiedModel,
      });

      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => {
          if (this.resizeRafId) {
            cancelAnimationFrame(this.resizeRafId);
          }
          this.resizeRafId = requestAnimationFrame(() => {
            if (this.diffEditorInstance && container) {
              const width = container.clientWidth;
              const height = container.clientHeight;
              if (width > 0 && height > 0) {
                this.diffEditorInstance.layout({ width, height });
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
    if (this.diffEditorInstance) {
      this.diffEditorInstance.dispose();
      this.diffEditorInstance = null;
    }
    if (this.originalModel) {
      this.originalModel.dispose();
      this.originalModel = null;
    }
    if (this.modifiedModel) {
      this.modifiedModel.dispose();
      this.modifiedModel = null;
    }
  }

  ngOnDestroy(): void {
    this.cleanupMonaco();
  }
}
