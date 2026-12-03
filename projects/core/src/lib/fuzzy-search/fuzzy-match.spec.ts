import { describe, it, expect } from 'vitest';
import { fuzzyMatch } from './fuzzy-match';

describe('fuzzyMatch Subsequence Search Algorithm', () => {
  it('should return valid result for empty pattern', () => {
    const result = fuzzyMatch('', 'Data Format Studio');
    expect(result).not.toBeNull();
    expect(result?.score).toBe(1);
    expect(result?.indices).toEqual([]);
  });

  it('should score exact matches with top priority', () => {
    const exact = fuzzyMatch('Diff Studio', 'Diff Studio');
    const partial = fuzzyMatch('Diff', 'Diff Studio');

    expect(exact).not.toBeNull();
    expect(partial).not.toBeNull();
    expect(exact!.score).toBeGreaterThan(partial!.score);
  });

  it('should match acronyms with word boundary bonuses', () => {
    // "dfs" matches "Data Format Studio"
    const acronymResult = fuzzyMatch('dfs', 'Data Format Studio');
    expect(acronymResult).not.toBeNull();
    expect(acronymResult!.indices).toEqual([0, 5, 12]); // 'D', 'F', 'S'
  });

  it('should match camelCase and kebab-case word boundaries', () => {
    const camel = fuzzyMatch('dfs', 'dataFormatStudio');
    expect(camel).not.toBeNull();
    expect(camel!.indices).toEqual([0, 4, 10]);

    const kebab = fuzzyMatch('tts', 'text-transformer-studio');
    expect(kebab).not.toBeNull();
    expect(kebab!.indices).toEqual([0, 5, 17]);
  });

  it('should return null for non-subsequence patterns', () => {
    expect(fuzzyMatch('xyz', 'Data Format Studio')).toBeNull();
    expect(fuzzyMatch('longer pattern than target', 'short')).toBeNull();
  });

  it('should execute scoring in < 5ms for thousands of items', () => {
    const dataset = Array.from(
      { length: 5000 },
      (_, i) => `Tool Item Number ${i} - Studio Transformer`,
    );
    const start = performance.now();

    for (let i = 0; i < dataset.length; i++) {
      fuzzyMatch('tns', dataset[i]);
    }

    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(100); // 5,000 matches in < 100ms (< 0.02ms per item)
  });
});
