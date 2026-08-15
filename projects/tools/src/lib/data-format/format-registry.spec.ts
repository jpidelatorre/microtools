import { describe, it, expect, beforeEach } from 'vitest';
import { DataFormatRegistry, detectFormat } from './format-registry';

describe('DataFormatRegistry and Built-in Providers', () => {
  let registry: DataFormatRegistry;

  const sampleObject = {
    title: 'Microtools',
    version: 1,
    features: ['offline', 'privacy'],
    nested: { active: true },
  };

  const sampleCsvData = [
    { name: 'Alice', age: 30, city: 'London' },
    { name: 'Bob', age: 25, city: 'Paris' },
  ];

  beforeEach(() => {
    registry = new DataFormatRegistry();
  });

  it('should have all 5 standard format providers registered by default', () => {
    const formats = registry.getAllProviders().map((p) => p.id);
    expect(formats).toContain('json');
    expect(formats).toContain('yaml');
    expect(formats).toContain('toml');
    expect(formats).toContain('csv');
    expect(formats).toContain('xml');
  });

  describe('Format Auto-Detection (detectFormat)', () => {
    it('should default to json for empty or blank text', () => {
      expect(detectFormat('')).toBe('json');
      expect(detectFormat('   \n  \t')).toBe('json');
    });

    it('should detect JSON objects and arrays', () => {
      expect(detectFormat('{"key": "value"}')).toBe('json');
      expect(detectFormat('[1, 2, 3]')).toBe('json');
    });

    it('should detect XML documents and fragments', () => {
      expect(detectFormat('<?xml version="1.0"?><note><to>User</to></note>')).toBe('xml');
      expect(detectFormat('<root><item>Hello</item></root>')).toBe('xml');
    });

    it('should detect TOML configurations', () => {
      expect(detectFormat('[owner]\nname = "Tom"')).toBe('toml');
      expect(detectFormat('title = "TOML Example"\n[database]\nserver = "192.168.1.1"')).toBe('toml');
    });

    it('should detect CSV tabular text', () => {
      expect(detectFormat('name,age,city\nAlice,30,London\nBob,25,Paris')).toBe('csv');
    });

    it('should detect YAML mappings and lists', () => {
      expect(detectFormat('name: Microtools\nversion: 1.0.0\nfeatures:\n  - fast\n  - offline')).toBe('yaml');
    });
  });

  describe('JSON Provider', () => {
    it('should format, minify, and validate JSON', () => {
      const provider = registry.getProvider('json');
      expect(provider).toBeDefined();

      const raw = '{"a": 1, "b": [2, 3]}';
      const parsed = provider!.parse(raw);
      expect(parsed).toEqual({ a: 1, b: [2, 3] });

      const formatted = provider!.format(parsed, 2);
      expect(formatted).toContain('  "a": 1');

      const minified = provider!.minify(parsed);
      expect(minified).toBe('{"a":1,"b":[2,3]}');

      expect(provider!.validate(raw).valid).toBe(true);
      expect(provider!.validate('{invalid json}').valid).toBe(false);
    });
  });

  describe('YAML Provider', () => {
    it('should parse, format, and validate YAML', () => {
      const provider = registry.getProvider('yaml');
      expect(provider).toBeDefined();

      const yamlStr = 'title: Microtools\nversion: 1\n';
      const parsed = provider!.parse(yamlStr) as Record<string, unknown>;
      expect(parsed['title']).toBe('Microtools');
      expect(parsed['version']).toBe(1);

      const formatted = provider!.format(parsed, 2);
      expect(formatted).toContain('title: Microtools');

      expect(provider!.validate(yamlStr).valid).toBe(true);
    });

    it('should minify YAML into compact flow format', () => {
      const provider = registry.getProvider('yaml');
      expect(provider).toBeDefined();

      const minified = provider!.minify({ title: 'Microtools', count: 42 });
      expect(minified.trim()).toBe('{ title: Microtools, count: 42 }');
    });
  });

  describe('TOML Provider', () => {
    it('should parse, format, and validate TOML', () => {
      const provider = registry.getProvider('toml');
      expect(provider).toBeDefined();

      const tomlStr = 'title = "Microtools"\nversion = 1\n';
      const parsed = provider!.parse(tomlStr) as Record<string, unknown>;
      expect(parsed['title']).toBe('Microtools');
      expect(parsed['version']).toBe(1);

      const formatted = provider!.format(parsed);
      expect(formatted).toContain('title = "Microtools"');

      expect(provider!.validate(tomlStr).valid).toBe(true);
    });
  });

  describe('CSV Provider', () => {
    it('should parse and format CSV data with headers', () => {
      const provider = registry.getProvider('csv');
      expect(provider).toBeDefined();

      const csvStr = 'name,age,city\nAlice,30,London\nBob,25,Paris';
      const parsed = provider!.parse(csvStr);
      expect(parsed).toEqual([
        { name: 'Alice', age: '30', city: 'London' },
        { name: 'Bob', age: '25', city: 'Paris' },
      ]);

      const formatted = provider!.format(sampleCsvData);
      expect(formatted).toContain('name,age,city');
      expect(formatted).toContain('Alice,30,London');
    });
  });

  describe('XML Provider', () => {
    it('should parse, format, minify, and validate XML', () => {
      const provider = registry.getProvider('xml');
      expect(provider).toBeDefined();

      const xmlStr = '<root><title>Microtools</title><version>1</version></root>';
      const parsed = provider!.parse(xmlStr);
      expect(parsed).toBeDefined();

      const formatted = provider!.format(parsed, 2);
      expect(formatted).toContain('<root>');
      expect(formatted).toContain('<title>Microtools</title>');

      expect(provider!.validate(xmlStr).valid).toBe(true);
      expect(provider!.validate('<root><unclosed>').valid).toBe(false);
    });

    it('should minify XML without whitespace between tags', () => {
      const provider = registry.getProvider('xml');
      expect(provider).toBeDefined();

      const minified = provider!.minify({ root: { title: 'Microtools', version: 1 } });
      expect(minified).toBe('<root><title>Microtools</title><version>1</version></root>');
    });
  });

  describe('Cross-Format Conversions', () => {
    it('should convert JSON to YAML and back', () => {
      const json = JSON.stringify(sampleObject);
      const yaml = registry.convert(json, 'json', 'yaml');
      expect(yaml).toContain('title: Microtools');

      const restoredJson = registry.convert(yaml, 'yaml', 'json');
      expect(JSON.parse(restoredJson)).toEqual(sampleObject);
    });

    it('should convert JSON to TOML and back', () => {
      const data = { app: 'Microtools', count: 42 };
      const json = JSON.stringify(data);
      const toml = registry.convert(json, 'json', 'toml');
      expect(toml).toContain('app = "Microtools"');

      const restoredJson = registry.convert(toml, 'toml', 'json');
      expect(JSON.parse(restoredJson)).toEqual(data);
    });

    it('should convert JSON to CSV and back', () => {
      const json = JSON.stringify(sampleCsvData);
      const csv = registry.convert(json, 'json', 'csv');
      expect(csv).toContain('name,age,city');
      expect(csv).toContain('Alice');

      const restored = JSON.parse(registry.convert(csv, 'csv', 'json'));
      expect(restored.length).toBe(2);
      expect(restored[0].name).toBe('Alice');
    });

    it('should convert JSON to XML and back', () => {
      const json = JSON.stringify({ root: { title: 'Microtools', version: 1 } });
      const xml = registry.convert(json, 'json', 'xml');
      expect(xml).toContain('<root>');
      expect(xml).toContain('<title>Microtools</title>');

      const restoredJson = registry.convert(xml, 'xml', 'json');
      expect(JSON.parse(restoredJson)).toEqual({ root: { title: 'Microtools', version: 1 } });
    });
  });
});
