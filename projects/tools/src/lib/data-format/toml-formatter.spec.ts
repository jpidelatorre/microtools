import { describe, it, expect } from 'vitest';
import { formatTomlSource, minifyTomlSource } from './formats/toml-formatter';

describe('TOML 1.1 Formatter and Minifier', () => {
  describe('formatTomlSource', () => {
    it('normalizes spacing around =, brackets, and commas while preserving key order and # comments', () => {
      const input = [
        '# App config',
        'title="Microtools"   # inline comment',
        'ports=[8001,8001,8002]',
        'url = "https://example.com#anchor"',
      ].join('\n');

      const formatted = formatTomlSource(input, 2);
      expect(formatted).toBe(
        [
          '# App config',
          'title = "Microtools" # inline comment',
          'ports = [8001, 8001, 8002]',
          'url = "https://example.com#anchor"',
        ].join('\n')
      );
    });

    it('inserts blank lines before [table] and [[array]] headers without doubling existing blank lines', () => {
      const input = [
        'title = "Microtools"',
        '[server]',
        'host = "localhost"',
        '',
        '[database]',
        'port = 5432',
        '[[clients]]',
        'name = "alpha"',
      ].join('\n');

      const formatted = formatTomlSource(input, 2);
      expect(formatted).toBe(
        [
          'title = "Microtools"',
          '',
          '[server]',
          'host = "localhost"',
          '',
          '[database]',
          'port = 5432',
          '',
          '[[clients]]',
          'name = "alpha"',
        ].join('\n')
      );
    });

    it('expands inline tables across indented lines using indentSize (2 and 4)', () => {
      const input = 'point = { x = 1, y = 2, nested = { a = "hi", b = true } }';

      const formatted2 = formatTomlSource(input, 2);
      expect(formatted2).toBe(
        [
          'point = {',
          '  x = 1,',
          '  y = 2,',
          '  nested = {',
          '    a = "hi",',
          '    b = true,',
          '  },',
          '}',
        ].join('\n')
      );

      const formatted4 = formatTomlSource(input, 4);
      expect(formatted4).toBe(
        [
          'point = {',
          '    x = 1,',
          '    y = 2,',
          '    nested = {',
          '        a = "hi",',
          '        b = true,',
          '    },',
          '}',
        ].join('\n')
      );
    });

    it('preserves multiline strings untouched', () => {
      const input = [
        'desc="""',
        '  # not a comment',
        '  { not = "an inline table" }',
        '"""',
        'lit=\'\'\'raw # keep spaces\'\'\'',
      ].join('\n');

      const formatted = formatTomlSource(input, 2);
      expect(formatted).toBe(
        [
          'desc = """',
          '  # not a comment',
          '  { not = "an inline table" }',
          '"""',
          "lit = '''raw # keep spaces'''",
        ].join('\n')
      );
    });
  });

  describe('minifyTomlSource', () => {
    it('removes blank lines and unnecessary whitespace while preserving # comments and strings', () => {
      const input = [
        '# Header comment',
        '',
        'title = "Microtools"   # inline',
        'ports = [ 8001, 8002, 8003 ]',
        'url = "https://example.com#a  b"',
        '',
        '[server]',
        'host = "localhost"',
      ].join('\n');

      const minified = minifyTomlSource(input);
      expect(minified).toBe(
        [
          '# Header comment',
          'title="Microtools" # inline',
          'ports=[8001,8002,8003]',
          'url="https://example.com#a  b"',
          '[server]',
          'host="localhost"',
        ].join('\n')
      );
    });

    it('collapses multiline inline tables onto one line', () => {
      const input = [
        'point = {',
        '  x = 1,',
        '  y = 2,',
        '  nested = {',
        '    a = "hi",',
        '    b = true,',
        '  },',
        '}',
      ].join('\n');

      const minified = minifyTomlSource(input);
      expect(minified).toBe('point={x=1,y=2,nested={a="hi",b=true}}');
    });
  });
});
