import { describe, it, expect } from 'vitest';
import { computeDiff, preprocessText } from './diff-engine';

describe('DiffEngine and Preprocessing Pipeline', () => {
  describe('preprocessText', () => {
    it('should trim lines when trimLines is enabled', () => {
      const input = '  line 1  \n\tline 2\t';
      const output = preprocessText(input, { trimLines: true });
      expect(output).toBe('line 1\nline 2');
    });

    it('should collapse whitespace when ignoreWhitespace is enabled', () => {
      const input = 'const   a    =    1;';
      const output = preprocessText(input, { ignoreWhitespace: true });
      expect(output).toBe('const a = 1;');
    });

    it('should ignore empty lines when ignoreEmptyLines is enabled', () => {
      const input = 'line 1\n\n\nline 2\n';
      const output = preprocessText(input, { ignoreEmptyLines: true });
      expect(output).toBe('line 1\nline 2');
    });

    it('should lowercase text when ignoreCase is enabled', () => {
      const input = 'Hello WORLD';
      const output = preprocessText(input, { ignoreCase: true });
      expect(output).toBe('hello world');
    });
  });

  describe('computeDiff', () => {
    it('should detect added and removed lines accurately', () => {
      const original = 'line 1\nline 2\nline 3';
      const modified = 'line 1\nline 2 modified\nline 3\nline 4';

      const diff = computeDiff(original, modified);
      expect(diff.addedCount).toBe(2); // 'line 2 modified' + 'line 4'
      expect(diff.removedCount).toBe(1); // 'line 2'
      expect(diff.unchangedCount).toBe(2); // 'line 1' + 'line 3'
      expect(diff.similarityPercent).toBeGreaterThan(0);
      expect(diff.similarityPercent).toBeLessThan(100);
    });

    it('should calculate 100% similarity for identical documents', () => {
      const original = 'alpha\nbeta\ngamma';
      const modified = 'alpha\nbeta\ngamma';

      const diff = computeDiff(original, modified);
      expect(diff.addedCount).toBe(0);
      expect(diff.removedCount).toBe(0);
      expect(diff.similarityPercent).toBe(100);
    });

    it('should apply preprocessing filters before diff computation', () => {
      const original = '  Alpha  \n\nBeta';
      const modified = 'alpha\nbeta';

      // Without filters: different
      const rawDiff = computeDiff(original, modified);
      expect(rawDiff.similarityPercent).toBeLessThan(100);

      // With filters: identical
      const filteredDiff = computeDiff(original, modified, {
        ignoreCase: true,
        trimLines: true,
        ignoreEmptyLines: true,
      });
      expect(filteredDiff.addedCount).toBe(0);
      expect(filteredDiff.removedCount).toBe(0);
      expect(filteredDiff.similarityPercent).toBe(100);
    });
  });
});
