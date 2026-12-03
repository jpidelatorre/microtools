import { describe, it, expect } from 'vitest';
import { MicrotoolExecutionResult } from '@microtools/plugin-sdk';
import { TreeView } from '@microtools/ui';
import { dataFormatStudio } from './data-format-studio';
import { dataFormatStudioUi } from './data-format-studio-ui';

describe('dataFormatStudioUi contribution', () => {
  it('should bind to dataFormatStudio.id without optionsExtraComponent', () => {
    expect(dataFormatStudioUi.toolId).toBe(dataFormatStudio.id);
    expect(dataFormatStudioUi.optionsExtraComponent).toBeUndefined();
    expect(dataFormatStudioUi.optionsExtraAfterParamId).toBeUndefined();
  });

  it('should resolve TreeView with result.data when targetFormat is tree (or legacy operation is tree)', () => {
    const parsed = { name: 'Microtools', version: 1 };
    const result: MicrotoolExecutionResult = {
      output: '{"name":"Microtools","version":1}',
      isValid: true,
      data: parsed,
    };

    expect(dataFormatStudioUi.resolveOutputComponent?.({ targetFormat: 'tree' }, result)).toEqual({
      component: TreeView,
      inputs: { data: parsed },
    });

    expect(dataFormatStudioUi.resolveOutputComponent?.({ operation: 'tree' }, result)).toEqual({
      component: TreeView,
      inputs: { data: parsed },
    });
  });

  it('should return null from resolveOutputComponent when targetFormat is not tree', () => {
    const result: MicrotoolExecutionResult = {
      output: '{}',
      isValid: true,
      data: {},
    };

    expect(
      dataFormatStudioUi.resolveOutputComponent?.(
        { targetFormat: 'same', operation: 'format' },
        result,
      ),
    ).toBeNull();
    expect(
      dataFormatStudioUi.resolveOutputComponent?.(
        { targetFormat: 'json', operation: 'minify' },
        result,
      ),
    ).toBeNull();
    expect(
      dataFormatStudioUi.resolveOutputComponent?.(
        { targetFormat: 'yaml', operation: 'convert' },
        result,
      ),
    ).toBeNull();
    expect(dataFormatStudioUi.resolveOutputComponent?.({}, result)).toBeNull();
  });
});
