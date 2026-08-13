import {
  Component,
  ElementRef,
  inject,
  input,
  model,
  OnDestroy,
  OnInit,
  viewChild,
} from '@angular/core';
import { LayoutService } from '@microtools/core';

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
    }

    .diff-wrapper {
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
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
    }

    .native-diff-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      flex: 1;
      height: 100%;
      gap: 1px;
      background: rgba(255, 255, 255, 0.08);
    }

    .native-diff-pane {
      display: flex;
      flex-direction: column;
      background: #0f172a;
      height: 100%;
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
  protected readonly isMobile = this.layoutService.isMobile;

  readonly diffContainer = viewChild<ElementRef<HTMLDivElement>>('diffContainer');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private diffEditorInstance: any = null;

  ngOnInit(): void {
    if (typeof window === 'undefined') {
      this.useNativeFallback.set(true);
    }
  }

  toggleFallback(): void {
    this.useNativeFallback.update((fallback) => !fallback);
  }

  ngOnDestroy(): void {
    if (this.diffEditorInstance) {
      this.diffEditorInstance.dispose();
      this.diffEditorInstance = null;
    }
  }
}
