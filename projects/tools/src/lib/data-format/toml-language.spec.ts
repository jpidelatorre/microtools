import { describe, it, expect } from 'vitest';
import { tomlLanguageContribution } from './formats/toml-language';

describe('tomlLanguageContribution', () => {
  it('defines TOML language metadata, configuration, and Monarch tokenizer', () => {
    expect(tomlLanguageContribution.id).toBe('toml');
    expect(tomlLanguageContribution.extensions).toContain('.toml');
    expect(tomlLanguageContribution.aliases).toContain('TOML');
    expect(tomlLanguageContribution.mimetypes).toContain('application/toml');

    expect(tomlLanguageContribution.configuration?.comments?.lineComment).toBe('#');
    expect(tomlLanguageContribution.configuration?.brackets).toEqual([
      ['{', '}'],
      ['[', ']'],
    ]);

    const monarch = tomlLanguageContribution.monarchLanguage;
    expect(typeof monarch).toBe('object');
    if (typeof monarch === 'object') {
      expect(monarch.tokenizer).toBeDefined();
      expect(monarch.tokenizer['root']).toBeDefined();
    }
  });
});
