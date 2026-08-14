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
  selector: 'microtools-monaco-editor',
  template: `
    <div class="editor-wrapper" [class.native-mode]="useNativeFallback()">
      <div class="editor-toolbar">
        <span class="editor-lang-badge">{{ language() }}</span>
        <button
          type="button"
          class="fallback-toggle-btn"
          (click)="toggleFallback()"
          [attr.aria-label]="
            useNativeFallback() ? 'Switch to Monaco Editor' : 'Switch to Native Textarea'
          "
        >
          {{ useNativeFallback() ? '📝 Monaco' : '📄 Plain Text' }}
        </button>
      </div>

      @if (useNativeFallback()) {
        <textarea
          #nativeTextarea
          class="native-textarea"
          [value]="value()"
          (input)="onNativeInput($event)"
          [readOnly]="readOnly()"
          [placeholder]="placeholder()"
          aria-label="Code and text editor"
          spellcheck="false"
        ></textarea>
      } @else {
        <div #editorContainer class="monaco-container" role="region" aria-label="Monaco Editor"></div>
      }
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
      min-height: 200px;
      min-width: 0;
      max-width: 100%;
      overflow: hidden;
    }

    .editor-wrapper {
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

    .editor-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.3rem 0.6rem;
      background: rgba(15, 23, 42, 0.6);
      border-bottom: 1px solid rgba(255, 255, 255, 0.05);
      flex-shrink: 0;
    }

    .editor-lang-badge {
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

    .monaco-container {
      flex: 1;
      width: 100%;
      height: 100%;
      min-height: 180px;
      min-width: 0;
      max-width: 100%;
      overflow: hidden;
      position: relative;
    }

    .native-textarea {
      flex: 1;
      width: 100%;
      height: 100%;
      min-height: 180px;
      min-width: 0;
      max-width: 100%;
      padding: 0.75rem;
      background: #0f172a;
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
export class MonacoEditorComponent implements OnInit, OnDestroy {
  readonly value = model<string>('');
  readonly language = input<string>('plaintext');
  readonly readOnly = input<boolean>(false);
  readonly placeholder = input<string>('');
  readonly useNativeFallback = model<boolean>(false);

  private readonly layoutService = inject(LayoutService);
  private readonly themeService = inject(ThemeService);
  private readonly isMobile = this.layoutService.isMobile;

  readonly editorContainer = viewChild<ElementRef<HTMLDivElement>>('editorContainer');
  private editorInstance: MonacoType.editor.IStandaloneCodeEditor | null = null;
  private monacoApi: typeof MonacoType | null = null;
  private resizeObserver?: ResizeObserver;
  private resizeRafId?: number;

  constructor() {
    afterNextRender(() => {
      if (!this.useNativeFallback()) {
        this.initMonaco();
      }
    });

    // Reactive effect for value synchronization
    effect(() => {
      const val = this.value();
      if (this.editorInstance && this.editorInstance.getValue() !== val) {
        this.editorInstance.setValue(val ?? '');
      }
    });

    // Reactive effect for language update
    effect(() => {
      const lang = this.language();
      if (this.editorInstance && this.monacoApi) {
        const model = this.editorInstance.getModel();
        if (model) {
          this.monacoApi.editor.setModelLanguage(model, lang);
        }
      }
    });

    // Reactive effect for readOnly and theme update
    effect(() => {
      const isReadOnly = this.readOnly();
      const theme = this.themeService.effectiveTheme();
      if (this.editorInstance && this.monacoApi) {
        this.editorInstance.updateOptions({
          readOnly: isReadOnly,
          theme: theme === 'vs-light' ? 'vs' : theme === 'hc-black' ? 'hc-black' : 'vs-dark',
        });
      }
    });
  }

  ngOnInit(): void {
    if (typeof window === 'undefined') {
      this.useNativeFallback.set(true);
    }
  }

  async initMonaco(): Promise<void> {
    const container = this.editorContainer()?.nativeElement;
    if (!container || this.editorInstance) return;

    try {
      this.monacoApi = await loadMonaco();
      const theme = this.themeService.effectiveTheme();
      const options = getAdaptiveMonacoOptions({
        isMobile: this.isMobile(),
        language: this.language(),
        readOnly: this.readOnly(),
        theme: theme === 'vs-light' ? 'vs' : theme === 'hc-black' ? 'hc-black' : 'vs-dark',
      });

      this.editorInstance = this.monacoApi.editor.create(container, {
        ...options,
        value: this.value(),
        automaticLayout: false, // Managed manually via throttled ResizeObserver to prevent horizontal expansion loops
      });

      this.editorInstance.onDidChangeModelContent(() => {
        if (this.editorInstance) {
          const currentVal = this.editorInstance.getValue();
          if (currentVal !== this.value()) {
            this.value.set(currentVal);
          }
        }
      });

      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => {
          if (this.resizeRafId) {
            cancelAnimationFrame(this.resizeRafId);
          }
          this.resizeRafId = requestAnimationFrame(() => {
            if (this.editorInstance && container) {
              const width = container.clientWidth;
              const height = container.clientHeight;
              if (width > 0 && height > 0) {
                this.editorInstance.layout({ width, height });
              }
            }
          });
        });
        this.resizeObserver.observe(container);
      }
    } catch (e) {
      console.warn('Monaco editor initialization failed, falling back to native textarea:', e);
      this.useNativeFallback.set(true);
    }
  }

  toggleFallback(): void {
    const nextFallback = !this.useNativeFallback();
    this.useNativeFallback.set(nextFallback);

    if (!nextFallback) {
      setTimeout(() => {
        this.initMonaco();
      }, 50);
    } else if (this.editorInstance) {
      this.editorInstance.dispose();
      this.editorInstance = null;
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

  ngOnDestroy(): void {
    if (this.resizeRafId) {
      cancelAnimationFrame(this.resizeRafId);
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    if (this.editorInstance) {
      this.editorInstance.dispose();
      this.editorInstance = null;
    }
  }
}
