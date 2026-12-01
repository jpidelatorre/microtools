import { describe, it, expect } from 'vitest';
import { getAdaptiveMonacoOptions } from './monaco-config';

describe('getAdaptiveMonacoOptions', () => {
  it('should disable minimap, folding, and glyph margin on mobile', () => {
    const mobileOptions = getAdaptiveMonacoOptions({
      isMobile: true,
      language: 'json',
      readOnly: false,
    });

    expect(mobileOptions.minimap?.enabled).toBe(false);
    expect(mobileOptions.folding).toBe(false);
    expect(mobileOptions.glyphMargin).toBe(false);
    expect('fontSize' in mobileOptions).toBe(false);
    expect(mobileOptions.language).toBe('json');
    expect(mobileOptions.readOnly).toBe(false);
  });

  it('should enable minimap, folding, and glyph margin on desktop', () => {
    const desktopOptions = getAdaptiveMonacoOptions({
      isMobile: false,
      language: 'typescript',
      readOnly: true,
    });

    expect(desktopOptions.minimap?.enabled).toBe(true);
    expect(desktopOptions.folding).toBe(true);
    expect(desktopOptions.glyphMargin).toBe(true);
    expect('fontSize' in desktopOptions).toBe(false);
    expect(desktopOptions.language).toBe('typescript');
    expect(desktopOptions.readOnly).toBe(true);
  });
});
