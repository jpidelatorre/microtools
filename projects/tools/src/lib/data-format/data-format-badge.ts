import { Component, computed, inject } from '@angular/core';
import { ToolExecutionService } from '@microtools/core';
import { ToolUiContribution, TreeView } from '@microtools/ui';
import { dataFormatStudio } from './data-format-studio';

/**
 * Displays the auto-detected source data format badge in the Data Format Studio options bar.
 */
@Component({
  selector: 'microtools-data-format-badge',
  template: `
    @if (showBadge()) {
      <span class="detected-badge" aria-label="Detected Format">Detected: {{ detectedFormat().toUpperCase() }}</span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
    }

    .detected-badge {
      font-size: 0.675rem;
      font-weight: 700;
      color: var(--ide-accent, #007acc);
      background: var(--ide-bg-selected, rgba(56, 189, 248, 0.15));
      border: 1px solid var(--ide-border-active, #007acc);
      padding: 2px 6px;
      border-radius: 2px;
      white-space: nowrap;
    }
  `,
})
export class DataFormatBadge {
  private readonly execution = inject(ToolExecutionService);

  readonly showBadge = computed(() => this.execution.values()['sourceFormat'] === 'auto');
  readonly detectedFormat = computed(() =>
    String((this.execution.result().metadata?.['detectedFormat'] as string | undefined) ?? 'json')
  );
}

/**
 * Custom UI contribution for Data Format Studio: adds the auto-detected format badge
 * and renders TreeView when `targetFormat` is `'tree'` (or legacy `operation` is `'tree'`).
 */
export const dataFormatStudioUi: ToolUiContribution = {
  toolId: dataFormatStudio.id,
  optionsExtraComponent: DataFormatBadge,
  optionsExtraAfterParamId: 'sourceFormat',
  resolveOutputComponent: (values, result) =>
    values['targetFormat'] === 'tree' || values['operation'] === 'tree'
      ? { component: TreeView, inputs: { data: result.data } }
      : null,
};
