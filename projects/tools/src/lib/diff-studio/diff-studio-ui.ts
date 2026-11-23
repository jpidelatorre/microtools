import { Component, computed, inject } from '@angular/core';
import { ToolExecutionService } from '@microtools/core';
import { ToolUiContribution } from '@microtools/ui';
import { DiffStudioData, DiffStudioStats, diffStudio } from './diff-studio';

/**
 * Displays the input-swap button and diff statistics badges in the Diff Studio options bar.
 */
@Component({
  selector: 'microtools-diff-studio-toolbar',
  template: `
    <div class="diff-toolbar-extras">
      <button
        type="button"
        class="swap-btn"
        (click)="swap()"
        aria-label="Swap original and modified inputs"
      >
        ⇄ Swap
      </button>

      @if (stats(); as s) {
        <div class="diff-stats-bar" aria-label="Diff Statistics">
          <span class="stat-badge added">+{{ s.added }} Added</span>
          <span class="stat-badge removed">-{{ s.removed }} Removed</span>
          <span class="stat-badge similarity">{{ s.similarity }}% Match</span>
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
    }

    .diff-toolbar-extras {
      display: flex;
      flex-direction: row;
      align-items: center;
      gap: 12px;
      white-space: nowrap;
    }

    .swap-btn {
      background: var(--ide-bg-hover, rgba(255, 255, 255, 0.08));
      border: 1px solid var(--ide-border, #2d2d2d);
      color: var(--ide-fg-primary, #cccccc);
      padding: 0 8px;
      height: 22px;
      border-radius: 2px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.15s ease;
    }

    .swap-btn:hover {
      background: var(--ide-bg-active, rgba(255, 255, 255, 0.12));
      color: var(--ide-fg-active, #ffffff);
      border-color: var(--ide-border-active, #007acc);
    }

    .diff-stats-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
    }

    .stat-badge {
      font-size: 11px;
      font-weight: 700;
      padding: 1px 6px;
      border-radius: 2px;
    }

    .stat-badge.added {
      background: var(--ide-success-bg, rgba(34, 197, 94, 0.15));
      color: var(--ide-success-fg, #4ade80);
      border: 1px solid var(--ide-success-border, rgba(34, 197, 94, 0.3));
    }

    .stat-badge.removed {
      background: var(--ide-error-bg, rgba(239, 68, 68, 0.15));
      color: var(--ide-error-fg, #f87171);
      border: 1px solid var(--ide-error-border, rgba(239, 68, 68, 0.3));
    }

    .stat-badge.similarity {
      background: var(--ide-bg-selected, rgba(56, 189, 248, 0.15));
      color: var(--ide-accent, #007acc);
      border: 1px solid var(--ide-border-active, #007acc);
    }
  `,
})
export class DiffStudioToolbarComponent {
  private readonly execution = inject(ToolExecutionService);

  readonly stats = computed<DiffStudioStats | null>(
    () => (this.execution.result().data as DiffStudioData | undefined)?.stats ?? null
  );

  swap(): void {
    this.execution.swapPrimarySecondaryInputs();
  }
}

/**
 * Custom UI contribution for Diff Studio: adds swap action and diff stats badges.
 */
export const diffStudioUi: ToolUiContribution = {
  toolId: diffStudio.id,
  optionsExtraComponent: DiffStudioToolbarComponent,
};
