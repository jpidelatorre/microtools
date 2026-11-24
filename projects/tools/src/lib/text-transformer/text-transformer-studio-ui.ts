import { ToolUiContribution } from '@microtools/ui';
import { AllCaseStylesView } from './all-case-styles-view';
import {
  CaseAllData,
  normalizeTransformCategory,
  textTransformerStudio,
} from './text-transformer-studio';
import { TokenDecodeResult } from './token-decoder-registry';
import { TokenInspectorView } from './token-inspector-view';

/**
 * Custom UI contribution for Text Transformer Studio:
 * - Renders copyable `AllCaseStylesView` cards when `caseType === 'all'`.
 * - Renders `TokenInspectorView` when in `token` category with `tokenViewMode !== 'raw'`.
 */
export const textTransformerStudioUi: ToolUiContribution = {
  toolId: textTransformerStudio.id,
  resolveOutputComponent: (values, result) => {
    if (!result.isValid || !result.data) {
      return null;
    }

    const category = normalizeTransformCategory(values['transformCategory'] as string | undefined);

    if (category === 'case' && values['caseType'] === 'all') {
      const data = result.data as CaseAllData;
      if (data.kind === 'case-all') {
        return {
          component: AllCaseStylesView,
          inputs: { items: data.items },
        };
      }
    }

    if (category === 'token' && (values['tokenViewMode'] ?? 'visual') !== 'raw') {
      return {
        component: TokenInspectorView,
        inputs: { tokenResult: result.data as TokenDecodeResult },
      };
    }

    return null;
  },
};
