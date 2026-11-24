import { describe, it, expect } from 'vitest';
import {
  BUILT_IN_DIFF_PREPROCESSORS,
  DiffPreprocessingRegistry,
  createDefaultDiffPreprocessingRegistry,
  defaultDiffPreprocessingRegistry,
} from './diff-preprocessing-registry';

describe('DiffPreprocessingRegistry', () => {
  it('should register Collapse Whitespace, Ignore Casing, and Ignore Blank Lines extensions by default', () => {
    const all = defaultDiffPreprocessingRegistry.getAll();
    expect(all.map((e) => e.id)).toEqual([
      'collapseWhitespace',
      'ignoreCase',
      'ignoreEmptyLines',
    ]);
    expect(all.map((e) => e.label)).toEqual([
      'Collapse Whitespace',
      'Ignore Casing',
      'Ignore Blank Lines',
    ]);
    expect(BUILT_IN_DIFF_PREPROCESSORS.length).toBe(3);
  });

  it('should apply Collapse Whitespace per line without mutating line breaks', () => {
    const input = 'const   a  =\t\t1;\nlet   b =   2;';
    const output = defaultDiffPreprocessingRegistry.apply(input, ['collapseWhitespace']);
    expect(output).toBe('const a = 1;\nlet b = 2;');
  });

  it('should apply Ignore Casing', () => {
    const input = 'Hello WORLD\nFoo Bar';
    const output = defaultDiffPreprocessingRegistry.apply(input, ['ignoreCase']);
    expect(output).toBe('hello world\nfoo bar');
  });

  it('should apply Ignore Blank Lines', () => {
    const input = 'line 1\n\n   \n\t\nline 2\n';
    const output = defaultDiffPreprocessingRegistry.apply(input, ['ignoreEmptyLines']);
    expect(output).toBe('line 1\nline 2');
  });

  it('should compose multiple active filters in order and leave text untouched when none are active', () => {
    const input = '  HELLO   World \n\n  FOO\t\tBAR  ';
    expect(defaultDiffPreprocessingRegistry.apply(input, [])).toBe(input);

    const combined = defaultDiffPreprocessingRegistry.apply(input, [
      'ignoreEmptyLines',
      'ignoreCase',
      'collapseWhitespace',
    ]);
    expect(combined).toBe(' hello world \n foo bar ');
  });

  it('should support registering custom preprocessing extensions in a fresh registry', () => {
    const registry = createDefaultDiffPreprocessingRegistry();
    registry.register({
      id: 'stripComments',
      label: 'Strip Line Comments',
      order: 40,
      transform: (text) =>
        text
          .split(/\r?\n/)
          .filter((line) => !line.trim().startsWith('//'))
          .join('\n'),
    });

    expect(registry.get('stripComments')?.label).toBe('Strip Line Comments');
    expect(registry.getAll().length).toBe(4);
    expect(
      registry.apply('// comment\nconst x = 1;', ['stripComments'])
    ).toBe('const x = 1;');

    const emptyRegistry = new DiffPreprocessingRegistry();
    expect(emptyRegistry.getAll()).toEqual([]);
  });
});
