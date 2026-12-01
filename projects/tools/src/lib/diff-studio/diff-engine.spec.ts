import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  computeDiff,
  preprocessText,
  generateUnifiedPatch,
  downloadPatchFile,
  copyPatchToClipboard,
} from './diff-engine';

describe('DiffEngine and Preprocessing Pipeline', () => {
  describe('preprocessText', () => {
    it('should handle empty or null string', () => {
      expect(preprocessText('')).toBe('');
      expect(preprocessText(null as any)).toBe('');
    });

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
    it('should return 100% similarity for both empty inputs', () => {
      const diff = computeDiff('', '');
      expect(diff.similarityPercent).toBe(100);
      expect(diff.addedCount).toBe(0);
      expect(diff.removedCount).toBe(0);
      expect(diff.changes).toEqual([]);
    });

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

  describe('generateUnifiedPatch', () => {
    it('should generate valid GNU unified patch format', () => {
      const original = 'const a = 1;\nconst b = 2;\n';
      const modified = 'const a = 1;\nconst b = 3;\nconst c = 4;\n';

      const patch = generateUnifiedPatch(original, modified);

      expect(patch).toContain('--- original');
      expect(patch).toContain('+++ modified');
      expect(patch).toContain('@@');
      expect(patch).toContain('-const b = 2;');
      expect(patch).toContain('+const b = 3;');
      expect(patch).toContain('+const c = 4;');
    });

    it('should accept custom file names and headers', () => {
      const original = 'foo\n';
      const modified = 'bar\n';

      const patch = generateUnifiedPatch(original, modified, {
        oldFileName: 'a/source.ts',
        newFileName: 'b/source.ts',
        oldHeader: '2026-08-20',
        newHeader: '2026-08-23',
      });

      expect(patch).toContain('--- a/source.ts\t2026-08-20');
      expect(patch).toContain('+++ b/source.ts\t2026-08-23');
      expect(patch).toContain('-foo');
      expect(patch).toContain('+bar');
    });

    it('should apply preprocessing options before patch generation', () => {
      const original = '  HELLO  \n';
      const modified = 'hello\n';

      // With ignoreCase and trimLines, patch should indicate no line changes
      const patch = generateUnifiedPatch(original, modified, {
        ignoreCase: true,
        trimLines: true,
      });

      expect(patch).toContain('--- original');
      expect(patch).toContain('+++ modified');
      expect(patch).not.toContain('-  HELLO  ');
    });

    it('should handle empty or identical documents', () => {
      const patch = generateUnifiedPatch('same text\n', 'same text\n');
      expect(patch).toContain('--- original');
      expect(patch).toContain('+++ modified');
      expect(patch).not.toContain('+same text');
    });
  });

  describe('downloadPatchFile', () => {
    let mockCreateObjectURL: any;
    let mockRevokeObjectURL: any;

    beforeEach(() => {
      mockCreateObjectURL = vi.fn(() => 'blob:http://localhost/test-blob');
      mockRevokeObjectURL = vi.fn();
      globalThis.URL.createObjectURL = mockCreateObjectURL;
      globalThis.URL.revokeObjectURL = mockRevokeObjectURL;
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('should create anchor, trigger click and download file', () => {
      const clickSpy = vi.fn();
      const origCreateElement = document.createElement.bind(document);

      vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
        const el = origCreateElement(tagName);
        if (tagName === 'a') {
          el.click = clickSpy;
        }
        return el;
      });

      const patch = '--- original\n+++ modified\n@@ -1 +1 @@\n-a\n+b\n';
      const result = downloadPatchFile(patch, 'test-diff.patch');

      expect(result).toBe(true);
      expect(mockCreateObjectURL).toHaveBeenCalled();
      expect(clickSpy).toHaveBeenCalled();
    });

    it('should handle exceptions gracefully and return false', () => {
      globalThis.URL.createObjectURL = vi.fn(() => {
        throw new Error('Blob URL creation error');
      });

      const result = downloadPatchFile('patch text');
      expect(result).toBe(false);
    });
  });

  describe('copyPatchToClipboard', () => {
    afterEach(() => {
      vi.restoreAllMocks();
      delete (document as any).execCommand;
    });

    it('should use navigator.clipboard.writeText when available', async () => {
      const writeTextSpy = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: writeTextSpy },
        configurable: true,
      });

      const result = await copyPatchToClipboard('sample patch');
      expect(result).toBe(true);
      expect(writeTextSpy).toHaveBeenCalledWith('sample patch');
    });

    it('should fallback to document.execCommand when clipboard API throws', async () => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: vi.fn().mockRejectedValue(new Error('Permission denied')) },
        configurable: true,
      });

      (document as any).execCommand = vi.fn().mockReturnValue(true);

      const result = await copyPatchToClipboard('fallback patch');
      expect(result).toBe(true);
      expect((document as any).execCommand).toHaveBeenCalledWith('copy');
    });

    it('should return false if copy fails completely', async () => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: vi.fn().mockRejectedValue(new Error('Failed')) },
        configurable: true,
      });

      (document as any).execCommand = vi.fn().mockImplementation(() => {
        throw new Error('execCommand failed');
      });

      const result = await copyPatchToClipboard('patch');
      expect(result).toBe(false);
    });
  });
});
