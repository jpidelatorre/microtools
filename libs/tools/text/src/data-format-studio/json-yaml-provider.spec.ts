import { describe, it, expect } from 'vitest';
import { JsonFormatProvider } from './extensions/json-format-provider.js';
import { YamlFormatProvider } from './extensions/yaml-format-provider.js';
import { JsonToYamlConverter, YamlToJsonConverter } from './extensions/json-yaml-converter.js';
import { DataFormatStudioPlugin } from './data-format-studio.plugin.js';

describe('Data Format Studio Providers & Converters', () => {
  const sampleJson = '{\n  "name": "Microtools",\n  "version": "0.1.0"\n}';
  const sampleYaml = 'name: Microtools\nversion: 0.1.0\n';

  it('should format and minify JSON content correctly', () => {
    const formatted = JsonFormatProvider.format('{"a":1}');
    expect(formatted.data).toBe('{\n  "a": 1\n}');
    expect(formatted.error).toBeUndefined();

    const minified = JsonFormatProvider.minify('{\n  "a": 1\n}');
    expect(minified.data).toBe('{"a":1}');
  });

  it('should format and minify YAML content correctly', () => {
    const formatted = YamlFormatProvider.format('a: 1');
    expect(formatted.data).toContain('a: 1');
    expect(formatted.error).toBeUndefined();
  });

  it('should perform two-way JSON and YAML conversion', () => {
    const jsonToYaml = JsonToYamlConverter.convert(sampleJson);
    expect(jsonToYaml.data).toContain('name: Microtools');

    const yamlToJson = YamlToJsonConverter.convert(sampleYaml);
    expect(yamlToJson.data).toContain('"name": "Microtools"');
  });

  it('should execute plugin with conversion mode correctly', () => {
    const plugin = new DataFormatStudioPlugin();
    const result = plugin.execute({
      inputData: sampleJson,
      inputFormat: 'json',
      outputFormat: 'yaml',
      indentSize: 2,
      mode: 'convert'
    });

    expect(result.isValid).toBe(true);
    expect(result.outputData).toContain('name: Microtools');
  });
});
