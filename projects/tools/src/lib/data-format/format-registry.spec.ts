import { describe, it, expect, beforeEach } from 'vitest';
import {
  createDefaultFormatRegistry,
  DataFormatExtension,
  DataFormatRegistry,
  detectFormat,
} from './format-registry';

describe('DataFormatRegistry and Built-in Extensions', () => {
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
    registry = createDefaultFormatRegistry();
  });

  it('should start empty when constructed without initial extensions', () => {
    const emptyRegistry = new DataFormatRegistry();
    expect(emptyRegistry.getAll()).toEqual([]);
    expect(emptyRegistry.get('json')).toBeUndefined();
    expect(emptyRegistry.detect('{"a": 1}')).toBe('json');
  });

  it('should have all 5 standard format extensions registered by default', () => {
    const formats = registry.getAll().map((ext) => ext.id);
    expect(formats).toContain('json');
    expect(formats).toContain('yaml');
    expect(formats).toContain('toml');
    expect(formats).toContain('csv');
    expect(formats).toContain('xml');
  });

  describe('Format Auto-Detection (detectFormat / registry.detect)', () => {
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

    it('should respect detectPriority regardless of registration order', () => {
      const customRegistry = new DataFormatRegistry();
      const lowPriority: DataFormatExtension = {
        id: 'low',
        name: 'Low',
        language: 'plaintext',
        detectPriority: 50,
        parse: (t) => t,
        format: (d) => String(d),
        minify: (d) => String(d),
        validate: () => ({ valid: true }),
        detect: () => true,
      };
      const highPriority: DataFormatExtension = {
        id: 'high',
        name: 'High',
        language: 'plaintext',
        detectPriority: 10,
        parse: (t) => t,
        format: (d) => String(d),
        minify: (d) => String(d),
        validate: () => ({ valid: true }),
        detect: () => true,
      };

      customRegistry.register(lowPriority);
      customRegistry.register(highPriority);

      expect(customRegistry.detect('anything')).toBe('high');
    });
  });

  describe('JSON Extension', () => {
    it('should format, minify, and validate JSON', () => {
      const extension = registry.get('json');
      expect(extension).toBeDefined();

      const raw = '{"a": 1, "b": [2, 3]}';
      const parsed = extension!.parse(raw);
      expect(parsed).toEqual({ a: 1, b: [2, 3] });

      const formatted = extension!.format(parsed, 2);
      expect(formatted).toContain('  "a": 1');

      const minified = extension!.minify(parsed);
      expect(minified).toBe('{"a":1,"b":[2,3]}');

      expect(extension!.validate(raw).valid).toBe(true);
      expect(extension!.validate('{invalid json}').valid).toBe(false);
    });
  });

  describe('YAML Extension', () => {
    it('should parse, format, and validate YAML', () => {
      const extension = registry.get('yaml');
      expect(extension).toBeDefined();

      const yamlStr = 'title: Microtools\nversion: 1\n';
      const parsed = extension!.parse(yamlStr) as Record<string, unknown>;
      expect(parsed['title']).toBe('Microtools');
      expect(parsed['version']).toBe(1);

      const formatted = extension!.format(parsed, 2);
      expect(formatted).toContain('title: Microtools');

      expect(extension!.validate(yamlStr).valid).toBe(true);
    });

    it('should minify YAML into compact flow format', () => {
      const extension = registry.get('yaml');
      expect(extension).toBeDefined();

      const minified = extension!.minify({ title: 'Microtools', count: 42 });
      expect(minified.trim()).toBe('{ title: Microtools, count: 42 }');
    });
  });

  describe('TOML Extension', () => {
    it('should parse, format, and validate TOML', () => {
      const extension = registry.get('toml');
      expect(extension).toBeDefined();

      const tomlStr = 'title = "Microtools"\nversion = 1\n';
      const parsed = extension!.parse(tomlStr) as Record<string, unknown>;
      expect(parsed['title']).toBe('Microtools');
      expect(parsed['version']).toBe(1);

      const formatted = extension!.format(parsed);
      expect(formatted).toContain('title = "Microtools"');

      expect(extension!.validate(tomlStr).valid).toBe(true);
    });
  });

  describe('CSV Extension', () => {
    it('should parse and format CSV data with headers', () => {
      const extension = registry.get('csv');
      expect(extension).toBeDefined();

      const csvStr = 'name,age,city\nAlice,30,London\nBob,25,Paris';
      const parsed = extension!.parse(csvStr);
      expect(parsed).toEqual([
        { name: 'Alice', age: '30', city: 'London' },
        { name: 'Bob', age: '25', city: 'Paris' },
      ]);

      const formatted = extension!.format(sampleCsvData);
      expect(formatted).toContain('name,age,city');
      expect(formatted).toContain('Alice,30,London');
    });
  });

  describe('XML Extension', () => {
    it('should parse, format, minify, and validate XML', () => {
      const extension = registry.get('xml');
      expect(extension).toBeDefined();

      const xmlStr = '<root><title>Microtools</title><version>1</version></root>';
      const parsed = extension!.parse(xmlStr);
      expect(parsed).toBeDefined();

      const formatted = extension!.format(parsed, 2);
      expect(formatted).toContain('<root>');
      expect(formatted).toContain('<title>Microtools</title>');

      expect(extension!.validate(xmlStr).valid).toBe(true);
      expect(extension!.validate('<root><unclosed>').valid).toBe(false);
    });

    it('should minify XML without whitespace between tags', () => {
      const extension = registry.get('xml');
      expect(extension).toBeDefined();

      const minified = extension!.minify({ root: { title: 'Microtools', version: 1 } });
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
