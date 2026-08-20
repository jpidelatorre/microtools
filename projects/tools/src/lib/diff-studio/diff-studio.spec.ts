import { describe, it, expect } from 'vitest';
import { diffStudio } from './diff-studio';

describe('diffStudio Microtool', () => {
  it('should have valid metadata and input schema', () => {
    expect(diffStudio.id).toBe('diff-studio');
    expect(diffStudio.name).toBe('Code & Text Diff Studio');
    expect(diffStudio.category).toBe('text');
    expect(diffStudio.workspaceType).toBe('diff-editor');
  });

  it('should compute diff and return statistics', async () => {
    const result = await diffStudio.execute({
      originalText: 'const x = 1;\nconst y = 2;',
      modifiedText: 'const x = 1;\nconst y = 20;\nconst z = 3;',
      ignoreWhitespace: false,
    });

    expect(result.isValid).toBe(true);
    expect(result.stats.added).toBe(2);
    expect(result.stats.removed).toBe(1);
    expect(result.stats.similarity).toBeGreaterThan(0);
  });

  it('should apply preprocessing filter options', async () => {
    const result = await diffStudio.execute({
      originalText: '  CONST X = 1;  ',
      modifiedText: 'const x = 1;',
      ignoreCase: true,
      trimLines: true,
    });

    expect(result.isValid).toBe(true);
    expect(result.stats.added).toBe(0);
    expect(result.stats.removed).toBe(0);
    expect(result.stats.similarity).toBe(100);
  });
});
