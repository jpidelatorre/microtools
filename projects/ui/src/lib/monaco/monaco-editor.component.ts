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
} from '@angular/core';
import { LayoutService } from '@microtools/core';
import { getAdaptiveMonacoOptions } from './monaco-config';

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
    }

    .editor-wrapper {
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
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
    }

    .native-textarea {
      flex: 1;
      width: 100%;
      height: 100%;
      min-height: 180px;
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
  private readonly isMobile = this.layoutService.isMobile;

  readonly editorContainer = viewChild<ElementRef<HTMLDivElement>>('editorContainer');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private editorInstance: any = null;

  constructor() {
    effect(() => {
      const val = this.value();
      if (this.editorInstance && this.editorInstance.getValue() !== val) {
        this.editorInstance.setValue(val ?? '');
      }
    });
  }

  ngOnInit(): void {
    // If mobile or in SSR/Node testing without canvas, default fallback can be active
    if (typeof window === 'undefined') {
      this.useNativeFallback.set(true);
    }
  }

  toggleFallback(): void {
    this.useNativeFallback.update((fallback) => !fallback);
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
    if (this.editorInstance) {
      this.editorInstance.dispose();
      this.editorInstance = null;
    }
  }
}
