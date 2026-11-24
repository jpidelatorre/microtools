import { describe, it, expect } from 'vitest';
import { diffStudio } from './diff-studio';

describe('diffStudio Microtool', () => {
  it('should use workspaceType custom and declare standardized inputs without trimLines', () => {
    expect(diffStudio.id).toBe('diff-studio');
    expect(diffStudio.name).toBe('Code & Text Diff Studio');
    expect(diffStudio.category).toBe('text');
    expect(diffStudio.workspaceType).toBe('custom');

    const byId = new Map(diffStudio.inputs.map((i) => [i.id, i]));
    expect(byId.get('originalText')?.role).toBe('primary');
    expect(byId.get('modifiedText')?.role).toBe('secondary');
    expect(byId.get('language')?.role).toBe('option');
    expect(byId.get('language')?.defaultValue).toBe('typescript');
    expect(byId.get('inlineView')?.role).toBe('option');
    expect(byId.get('inlineView')?.defaultValue).toBe(false);
    expect(byId.get('ignoreTrimWhitespace')?.role).toBe('option');
    expect(byId.get('ignoreTrimWhitespace')?.defaultValue).toBe(false);
    expect(byId.get('collapseWhitespace')?.role).toBe('option');
    expect(byId.get('ignoreCase')?.role).toBe('option');
    expect(byId.get('ignoreEmptyLines')?.role).toBe('option');
    expect(byId.has('trimLines')).toBe(false);
  });

  it('should compute diff with selected language and return raw + filtered data', async () => {
    const result = await diffStudio.execute({
      originalText: 'const x = 1;\nconst y = 2;',
      modifiedText: 'const x = 1;\nconst y = 20;\nconst z = 3;',
      language: 'json',
      ignoreTrimWhitespace: false,
    });

    expect(result.isValid).toBe(true);
    expect(result.output).toContain('Diff Analysis:');
    expect(result.data?.original).toBe('const x = 1;\nconst y = 2;');
    expect(result.data?.modified).toBe('const x = 1;\nconst y = 20;\nconst z = 3;');
    expect(result.data?.activeFilters).toEqual([]);
    expect(result.data?.stats.added).toBe(2);
    expect(result.data?.stats.removed).toBe(1);
    expect(result.data?.stats.hunks).toBe(1);
    expect(result.data?.stats.similarity).toBeGreaterThan(0);
    expect(result.languages).toEqual({ input: 'json', output: 'json' });
  });

  it('should apply DiffPreprocessingRegistry filters non-destructively', async () => {
    const result = await diffStudio.execute({
      originalText: 'CONST   X = 1;\n\n',
      modifiedText: 'const x = 1;',
      ignoreCase: true,
      collapseWhitespace: true,
      ignoreEmptyLines: true,
    });

    expect(result.isValid).toBe(true);
    expect(result.data?.original).toBe('const x = 1;');
    expect(result.data?.modified).toBe('const x = 1;');
    expect(result.data?.activeFilters).toEqual([
      'collapseWhitespace',
      'ignoreCase',
      'ignoreEmptyLines',
    ]);
    expect(result.data?.stats.added).toBe(0);
    expect(result.data?.stats.removed).toBe(0);
    expect(result.data?.stats.hunks).toBe(0);
    expect(result.data?.stats.similarity).toBe(100);
  });
});
