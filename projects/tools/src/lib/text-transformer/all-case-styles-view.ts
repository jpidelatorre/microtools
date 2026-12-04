import { Component, input, signal } from '@angular/core';
import type { CasePreviewItem } from './text-transformer-studio';

/**
 * Renders copyable preview cards for all registered case & slug styles.
 */
@Component({
  selector: 'microtools-all-case-styles-view',
  template: `
    <div class="case-cards-container" role="region" aria-label="All Case Styles Preview">
      <div class="sr-only" aria-live="polite">{{ announcement() }}</div>
      <div class="case-cards-grid">
        @for (item of items(); track item.id) {
          <article class="case-card">
            <header class="case-card-header">
              <span class="case-label">{{ item.label }}</span>
              <button
                type="button"
                class="copy-btn"
                [attr.aria-label]="'Copy ' + item.label"
                (click)="copyValue(item)"
              >
                {{ copiedId() === item.id ? 'Copied' : 'Copy' }}
              </button>
            </header>
            <pre class="case-value"><code>{{ item.value }}</code></pre>
          </article>
        }
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
      overflow: auto;
      padding: 12px;
      background: var(--ide-bg-workspace, #181818);
      color: var(--ide-fg-primary, #cccccc);
      box-sizing: border-box;
      user-select: text;
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }

    .case-cards-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
      gap: 10px;
    }

    .case-card {
      border: 1px solid var(--ide-border, #2d2d2d);
      background: var(--ide-bg-sidebar, #1f1f1f);
      border-radius: 4px;
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 0;
    }

    .case-card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .case-label {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--ide-fg-secondary, #999999);
    }

    .copy-btn {
      background: var(--ide-bg-hover, rgba(255, 255, 255, 0.08));
      color: var(--ide-fg-primary, #cccccc);
      border: 1px solid var(--ide-border, #2d2d2d);
      border-radius: 3px;
      padding: 3px 8px;
      font-size: 0.75rem;
      cursor: pointer;
      min-height: 28px;
      user-select: none;
    }

    .copy-btn:hover {
      background: var(--ide-bg-active, rgba(255, 255, 255, 0.12));
      border-color: var(--ide-border-active, #007acc);
    }

    .case-value {
      margin: 0;
      font-family: var(--ide-font-editor, monospace);
      font-size: 0.8125rem;
      white-space: pre-wrap;
      word-break: break-word;
      color: var(--ide-fg-active, #ffffff);
    }

    @media (max-width: 767px) {
      .case-cards-grid {
        grid-template-columns: 1fr;
      }

      .copy-btn {
        min-height: 40px;
        min-width: 44px;
      }
    }
  `,
})
export class AllCaseStylesView {
  readonly items = input<CasePreviewItem[]>([]);

  protected readonly copiedId = signal<string | null>(null);
  protected readonly announcement = signal<string>('');

  async copyValue(item: CasePreviewItem): Promise<void> {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(item.value);
      }
      this.copiedId.set(item.id);
      this.announcement.set(`Copied ${item.label} to clipboard`);
    } catch {
      this.announcement.set(`Failed to copy ${item.label}`);
    }
  }
}
