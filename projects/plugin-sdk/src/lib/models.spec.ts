import { describe, it, expect } from 'vitest';
import {
  DiagnosticProblem,
  LanguagePickerOption,
  MicrotoolDefinition,
  MicrotoolExecutionResult,
  MicrotoolInputParam,
  MicrotoolLanguageConfig,
  getDefaultToolValues,
  resolveInputRole,
} from './models';

describe('MicrotoolDefinition & SDK Contracts', () => {
  it('should allow valid tool definition structures with MicrotoolExecutionResult and optional metadata', () => {
    const diagnostic: DiagnosticProblem = {
      id: 'diag-1',
      severity: 'warning',
      message: 'Trailing comma detected',
      line: 3,
      column: 12,
      source: 'json-parser',
    };

    const tool: MicrotoolDefinition = {
      id: 'test-tool',
      name: 'Test Tool',
      category: 'text',
      description: 'A test tool',
      icon: 'code',
      tags: ['test'],
      debounceMs: 150,
      inputs: [
        {
          id: 'input',
          label: 'Input',
          type: 'code',
          role: 'primary',
          ariaLabel: 'Primary Code Input',
          visibleWhen: (values) => values['enabled'] !== false,
        },
      ],
      outputs: [],
      execute: (): MicrotoolExecutionResult => ({
        output: 'ok',
        isValid: true,
        diagnostics: [diagnostic],
        data: { count: 1 },
        languages: { input: 'json', output: 'json' },
        metadata: { detectedFormat: 'json' },
      }),
    };

    expect(tool.id).toBe('test-tool');
    expect(tool.debounceMs).toBe(150);
    expect(tool.inputs[0].visibleWhen?.({ enabled: true })).toBe(true);
    expect(tool.inputs[0].visibleWhen?.({ enabled: false })).toBe(false);

    const res = tool.execute({});
    expect(res).toEqual({
      output: 'ok',
      isValid: true,
      diagnostics: [diagnostic],
      data: { count: 1 },
      languages: { input: 'json', output: 'json' },
      metadata: { detectedFormat: 'json' },
    });
  });
});

describe('resolveInputRole', () => {
  it('returns explicit param.role when specified regardless of type or position', () => {
    const param: MicrotoolInputParam = {
      id: 'custom',
      label: 'Custom',
      type: 'select',
      role: 'secondary',
    };
    expect(resolveInputRole(param, [param], 'dual-editor')).toBe('secondary');

    const statusBarParam: MicrotoolInputParam = {
      id: 'sourceFormat',
      label: 'Input Format',
      type: 'select',
      role: 'status-bar',
    };
    expect(resolveInputRole(statusBarParam, [statusBarParam], 'dual-editor')).toBe('status-bar');
  });

  it('supports LanguagePickerOption and MicrotoolLanguageConfig variants on MicrotoolDefinition', () => {
    const option: LanguagePickerOption = { id: 'json', label: 'JSON' };
    const dualConfig: MicrotoolLanguageConfig = {
      mode: 'dual',
      inputParamId: 'sourceFormat',
      outputParamId: 'targetFormat',
    };
    const singleConfig: MicrotoolLanguageConfig = { mode: 'single' };
    const noneConfig: MicrotoolLanguageConfig = { mode: 'none' };

    const tool: MicrotoolDefinition = {
      id: 'lang-config-tool',
      name: 'Lang Config Tool',
      category: 'text',
      description: 'Test languageConfig',
      icon: 'code',
      tags: [],
      languageConfig: dualConfig,
      inputs: [],
      outputs: [],
      execute: () => ({ output: '', isValid: true }),
    };

    expect(option).toEqual({ id: 'json', label: 'JSON' });
    expect(tool.languageConfig).toEqual(dualConfig);
    expect(singleConfig.mode).toBe('single');
    expect(noneConfig.mode).toBe('none');
  });

  it('infers primary for the first code/text input and secondary for the second in diff-editor', () => {
    const optionParam: MicrotoolInputParam = { id: 'mode', label: 'Mode', type: 'select' };
    const firstCode: MicrotoolInputParam = { id: 'orig', label: 'Orig', type: 'code' };
    const secondText: MicrotoolInputParam = { id: 'mod', label: 'Mod', type: 'text' };
    const inputs = [optionParam, firstCode, secondText];

    expect(resolveInputRole(optionParam, inputs, 'diff-editor')).toBe('option');
    expect(resolveInputRole(firstCode, inputs, 'diff-editor')).toBe('primary');
    expect(resolveInputRole(secondText, inputs, 'diff-editor')).toBe('secondary');
  });

  it('infers option for second code/text input when workspace is not diff-editor', () => {
    const first: MicrotoolInputParam = { id: 'a', label: 'A', type: 'code' };
    const second: MicrotoolInputParam = { id: 'b', label: 'B', type: 'text' };
    const inputs = [first, second];

    expect(resolveInputRole(first, inputs, 'dual-editor')).toBe('primary');
    expect(resolveInputRole(second, inputs, 'dual-editor')).toBe('option');
    expect(resolveInputRole(second, inputs)).toBe('option');
  });
});

describe('getDefaultToolValues', () => {
  it('returns defaultValue for each input and falls back to sensible type defaults', () => {
    const tool: MicrotoolDefinition = {
      id: 'defaults-test',
      name: 'Defaults Test',
      category: 'text',
      description: 'Test defaults',
      icon: 'code',
      tags: [],
      inputs: [
        { id: 'textWithDefault', label: 'T1', type: 'text', defaultValue: 'hello' },
        { id: 'textNoDefault', label: 'T2', type: 'code' },
        { id: 'boolFalse', label: 'B1', type: 'boolean', defaultValue: false },
        { id: 'boolNoDefault', label: 'B2', type: 'boolean' },
        { id: 'numZero', label: 'N1', type: 'number', defaultValue: 0 },
        { id: 'numNoDefault', label: 'N2', type: 'number' },
        {
          id: 'selectNoDefault',
          label: 'S1',
          type: 'select',
          options: [
            { label: 'First', value: 'first' },
            { label: 'Second', value: 'second' },
          ],
        },
        { id: 'selectWithDefault', label: 'S2', type: 'select', defaultValue: 'second' },
      ],
      outputs: [],
      execute: () => ({ output: '', isValid: true }),
    };

    expect(getDefaultToolValues(tool)).toEqual({
      textWithDefault: 'hello',
      textNoDefault: '',
      boolFalse: false,
      boolNoDefault: false,
      numZero: 0,
      numNoDefault: 0,
      selectNoDefault: 'first',
      selectWithDefault: 'second',
    });
  });
});
