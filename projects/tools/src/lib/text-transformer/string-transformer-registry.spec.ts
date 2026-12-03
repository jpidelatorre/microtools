import { describe, it, expect } from 'vitest';
import {
  StringTransformerRegistry,
  createDefaultStringTransformerRegistry,
} from './string-transformer-registry';

describe('StringTransformerRegistry', () => {
  it('registers and groups case, line, and codec extensions', () => {
    const registry = createDefaultStringTransformerRegistry();

    const caseExts = registry.getByGroup('case');
    expect(caseExts.map((e) => e.id)).toEqual([
      'camel',
      'pascal',
      'snake',
      'constant',
      'kebab',
      'title',
      'sentence',
      'dot',
      'slug',
    ]);

    const lineExts = registry.getByGroup('line');
    expect(lineExts.map((e) => e.id)).toEqual([
      'sort-asc',
      'sort-desc',
      'dedupe',
      'remove-empty',
      'trim',
    ]);

    const codecExts = registry.getByGroup('codec');
    expect(codecExts.map((e) => e.id)).toEqual([
      'base64',
      'base64url',
      'url',
      'hex',
      'binary',
      'html',
    ]);
  });

  it('executes case transforms line-by-line including slugifier', () => {
    const registry = createDefaultStringTransformerRegistry();

    expect(registry.transform('camel', 'hello world\nfoo_bar')).toBe('helloWorld\nfooBar');
    expect(registry.transform('slug', 'Café Crème!\nHello, World 2026')).toBe(
      'cafe-creme\nhello-world-2026',
    );
  });

  it('executes all 5 line utilities accurately', () => {
    const registry = createDefaultStringTransformerRegistry();

    expect(registry.transform('sort-asc', 'banana\nApple\ncherry')).toBe('Apple\nbanana\ncherry');
    expect(registry.transform('sort-desc', 'banana\nApple\ncherry')).toBe('cherry\nbanana\nApple');
    expect(registry.transform('dedupe', 'a\nb\na\nc\nb')).toBe('a\nb\nc');
    expect(registry.transform('remove-empty', 'a\n\n  \nb\n')).toBe('a\nb');
    expect(registry.transform('trim', '  hello  \n\tworld\t')).toBe('hello\nworld');
  });

  it('supports bidirectional encode/decode for codecs including base64url', () => {
    const registry = createDefaultStringTransformerRegistry();

    const encoded = registry.transform('base64url', 'subjects?_d=1&test=true', 'encode');
    expect(encoded).not.toContain('+');
    expect(encoded).not.toContain('/');
    expect(encoded).not.toContain('=');
    expect(registry.transform('base64url', encoded, 'decode')).toBe('subjects?_d=1&test=true');
  });

  it('allows custom extension registration and throws on unknown id', () => {
    const registry = new StringTransformerRegistry();
    registry.register({
      id: 'reverse',
      label: 'Reverse',
      group: 'custom',
      transform: (s) => s.split('').reverse().join(''),
    });

    expect(registry.transform('reverse', 'abc')).toBe('cba');
    expect(() => registry.transform('missing', 'abc')).toThrow(/Unknown string transformer/);
  });
});
