import { Component, computed, input, signal } from '@angular/core';
import type { TokenDecodeResult, TokenSection } from './token-decoder-registry';

/**
 * Visual card-based inspector for decoded tokens (e.g. JWT), displaying
 * validity status, badges, non-verification notice, copyable sections, and claims.
 */
@Component({
  selector: 'microtools-token-inspector-view',
  template: `
    <div class="token-inspector" role="region" aria-label="Token Inspector">
      <div class="sr-only" aria-live="polite">{{ announcement() }}</div>

      @if (tokenResult(); as decoded) {
        @if (decoded.isValid) {
          <div class="validity-banner" [attr.data-status]="decoded.status" role="status">
            <span class="status-pill">{{ statusLabel() }}</span>
            <span class="token-type">{{ decoded.tokenType }}</span>
            @if (decoded.warnings?.length) {
              <span class="status-warning">{{ decoded.warnings![0] }}</span>
            }
          </div>

          @if (decoded.badges.length > 0) {
            <div class="token-badges" aria-label="Token metadata">
              @for (badge of decoded.badges; track badge.label) {
                <span class="token-badge">
                  <strong>{{ badge.label }}:</strong> {{ badge.value }}
                </span>
              }
            </div>
          }

          @if (decoded.signature; as sig) {
            <div class="signature-notice" role="note">
              {{ sig.notice }}
            </div>
          }

          <div class="token-sections-grid">
            @for (section of decoded.sections; track section.id) {
              <article class="token-card">
                <header class="token-card-header">
                  <h3 class="token-card-title">{{ section.title }}</h3>
                  <button
                    type="button"
                    class="copy-btn"
                    [attr.aria-label]="'Copy ' + section.title + ' JSON'"
                    (click)="copySection(section)"
                  >
                    {{ copiedSectionId() === section.id ? 'Copied' : 'Copy JSON' }}
                  </button>
                </header>
                <pre class="token-json"><code>{{ section.rawJson }}</code></pre>
              </article>
            }
          </div>

          @if (timestampClaims().length > 0) {
            <section class="claims-card" aria-label="Timestamp Claims">
              <h3 class="token-card-title">Standard Time Claims</h3>
              <ul class="claims-list">
                @for (claim of timestampClaims(); track claim.key) {
                  <li class="claim-item">
                    <code class="claim-key">{{ claim.key }}</code>
                    <span class="claim-formatted">{{ claim.formatted }}</span>
                  </li>
                }
              </ul>
            </section>
          }
        } @else {
          <div class="validity-banner" data-status="invalid" role="alert">
            <span class="status-pill">Invalid</span>
            <span>{{ decoded.error ?? 'Unable to decode token' }}</span>
          </div>
        }
      }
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

    .token-inspector {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .validity-banner {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border-radius: 4px;
      border: 1px solid var(--ide-border, #2d2d2d);
      background: var(--ide-bg-sidebar, #1f1f1f);
      font-size: 0.8125rem;
    }

    .validity-banner[data-status='valid'] {
      border-color: var(--ide-success-border, rgba(34, 197, 94, 0.3));
      background: var(--ide-success-bg, rgba(34, 197, 94, 0.15));
      color: var(--ide-success-fg, #4ade80);
    }

    .validity-banner[data-status='expired'],
    .validity-banner[data-status='not-yet-valid'] {
      border-color: rgba(245, 158, 11, 0.45);
      background: rgba(245, 158, 11, 0.15);
      color: #fbbf24;
    }

    .validity-banner[data-status='invalid'] {
      border-color: var(--ide-error-border, rgba(239, 68, 68, 0.4));
      background: var(--ide-error-bg, rgba(239, 68, 68, 0.15));
      color: var(--ide-error-fg, #fca5a5);
    }

    .status-pill {
      font-weight: 700;
      text-transform: uppercase;
      font-size: 0.75rem;
      letter-spacing: 0.04em;
    }

    .token-type {
      font-weight: 600;
    }

    .token-badges {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .token-badge {
      font-size: 0.75rem;
      padding: 3px 8px;
      border-radius: 3px;
      border: 1px solid var(--ide-border, #2d2d2d);
      background: var(--ide-bg-sidebar, #1f1f1f);
    }

    .signature-notice {
      font-size: 0.75rem;
      padding: 6px 10px;
      border-radius: 3px;
      border: 1px solid var(--ide-border, #2d2d2d);
      background: var(--ide-bg-hover, rgba(255, 255, 255, 0.06));
      color: var(--ide-fg-secondary, #999999);
    }

    .token-sections-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }

    .token-card,
    .claims-card {
      border: 1px solid var(--ide-border, #2d2d2d);
      background: var(--ide-bg-sidebar, #1f1f1f);
      border-radius: 4px;
      padding: 10px;
      min-width: 0;
    }

    .token-card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
    }

    .token-card-title {
      margin: 0;
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--ide-fg-active, #ffffff);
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

    .token-json {
      margin: 0;
      font-family: var(--ide-font-editor, monospace);
      font-size: 0.8125rem;
      white-space: pre-wrap;
      word-break: break-word;
    }

    .claims-list {
      list-style: none;
      margin: 8px 0 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .claim-item {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      font-size: 0.8125rem;
    }

    .claim-key {
      font-family: var(--ide-font-editor, monospace);
      font-weight: 600;
      color: var(--ide-accent, #007acc);
    }

    @media (max-width: 767px) {
      .token-sections-grid {
        grid-template-columns: 1fr;
      }

      .copy-btn {
        min-height: 40px;
        min-width: 44px;
      }
    }
  `,
})
export class TokenInspectorView {
  readonly tokenResult = input<TokenDecodeResult | null>(null);

  protected readonly copiedSectionId = signal<string | null>(null);
  protected readonly announcement = signal<string>('');

  protected readonly statusLabel = computed(() => {
    const status = this.tokenResult()?.status;
    if (status === 'expired') return 'Expired';
    if (status === 'not-yet-valid') return 'Not Yet Valid';
    if (status === 'invalid') return 'Invalid';
    return 'Valid';
  });

  protected readonly timestampClaims = computed(() => {
    const claims = this.tokenResult()?.claims ?? [];
    return claims.filter((c) => Boolean(c.formatted));
  });

  async copySection(section: TokenSection): Promise<void> {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(section.rawJson);
      }
      this.copiedSectionId.set(section.id);
      this.announcement.set(`Copied ${section.title} JSON to clipboard`);
    } catch {
      this.announcement.set(`Failed to copy ${section.title}`);
    }
  }
}
