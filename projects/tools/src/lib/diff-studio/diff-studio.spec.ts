import { describe, it, expect } from 'vitest';
import { diffStudio } from './diff-studio';

describe('diffStudio Microtool', () => {
  it('should have valid metadata and standardized input roles/labels', () => {
    expect(diffStudio.id).toBe('diff-studio');
    expect(diffStudio.name).toBe('Code & Text Diff Studio');
    expect(diffStudio.category).toBe('text');
    expect(diffStudio.workspaceType).toBe('diff-editor');

    const byId = new Map(diffStudio.inputs.map((i) => [i.id, i]));
    expect(byId.get('originalText')?.role).toBe('primary');
    expect(byId.get('originalText')?.label).toBe('Original (Before)');
    expect(byId.get('originalText')?.placeholder).toBe('Original text/code...');

    expect(byId.get('modifiedText')?.role).toBe('secondary');
    expect(byId.get('modifiedText')?.label).toBe('Modified (After)');
    expect(byId.get('modifiedText')?.placeholder).toBe('Modified text/code...');

    expect(byId.get('ignoreWhitespace')?.role).toBe('option');
    expect(byId.get('ignoreCase')?.role).toBe('option');
    expect(byId.get('trimLines')?.role).toBe('option');
    expect(byId.get('ignoreEmptyLines')?.role).toBe('option');
  });

  it('should compute diff and return MicrotoolExecutionResult with DiffStudioData', async () => {
    const result = await diffStudio.execute({
      originalText: 'const x = 1;\nconst y = 2;',
      modifiedText: 'const x = 1;\nconst y = 20;\nconst z = 3;',
      ignoreWhitespace: false,
    });

    expect(result.isValid).toBe(true);
    expect(result.output).toContain('Diff Analysis:');
    expect(result.data?.original).toBe('const x = 1;\nconst y = 2;');
    expect(result.data?.modified).toBe('const x = 1;\nconst y = 20;\nconst z = 3;');
    expect(result.data?.stats.added).toBe(2);
    expect(result.data?.stats.removed).toBe(1);
    expect(result.data?.stats.similarity).toBeGreaterThan(0);
    expect(result.languages).toEqual({ input: 'typescript', output: 'typescript' });
  });

  it('should apply preprocessing filter options', async () => {
    const result = await diffStudio.execute({
      originalText: '  CONST X = 1;  ',
      modifiedText: 'const x = 1;',
      ignoreCase: true,
      trimLines: true,
    });

    expect(result.isValid).toBe(true);
    expect(result.data?.stats.added).toBe(0);
    expect(result.data?.stats.removed).toBe(0);
    expect(result.data?.stats.similarity).toBe(100);
  });
});
