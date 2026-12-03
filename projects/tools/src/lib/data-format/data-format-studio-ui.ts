import { ToolUiContribution, TreeView } from '@microtools/ui';
import { dataFormatStudio } from './data-format-studio';

/**
 * Custom UI contribution for Data Format Studio:
 * renders TreeView when `targetFormat` is `'tree'` (or legacy `operation` is `'tree'`).
 */
export const dataFormatStudioUi: ToolUiContribution = {
  toolId: dataFormatStudio.id,
  resolveOutputComponent: (values, result) =>
    values['targetFormat'] === 'tree' || values['operation'] === 'tree'
      ? { component: TreeView, inputs: { data: result.data } }
      : null,
};
