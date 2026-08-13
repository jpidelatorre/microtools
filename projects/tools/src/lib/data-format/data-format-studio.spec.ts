import { describe, it, expect } from 'vitest';
import { dataFormatStudio } from './data-format-studio';

describe('dataFormatStudio Microtool', () => {
  it('should have valid MicrotoolDefinition metadata', () => {
    expect(dataFormatStudio.id).toBe('text-data-studio');
    expect(dataFormatStudio.name).toBe('Data Format Studio');
    expect(dataFormatStudio.category).toBe('text');
    expect(dataFormatStudio.inputs.length).toBeGreaterThan(0);
    expect(dataFormatStudio.outputs.length).toBeGreaterThan(0);
  });

  it('should format JSON input by default', async () => {
    const result = await dataFormatStudio.execute({
      sourceText: '{"title":"Microtools","version":1}',
      sourceFormat: 'json',
      targetFormat: 'yaml',
      operation: 'format',
      indentSize: 2,
    });

    expect(result.isValid).toBe(true);
    expect(result.output).toContain('  "title": "Microtools"');
    expect(result.parsedData).toEqual({ title: 'Microtools', version: 1 });
  });

  it('should minify JSON input', async () => {
    const result = await dataFormatStudio.execute({
      sourceText: '{\n  "title": "Microtools"\n}',
      sourceFormat: 'json',
      targetFormat: 'json',
      operation: 'minify',
    });

    expect(result.isValid).toBe(true);
    expect(result.output).toBe('{"title":"Microtools"}');
  });

  it('should convert JSON to YAML', async () => {
    const result = await dataFormatStudio.execute({
      sourceText: '{"title":"Microtools"}',
      sourceFormat: 'json',
      targetFormat: 'yaml',
      operation: 'convert',
    });

    expect(result.isValid).toBe(true);
    expect(result.output).toContain('title: Microtools');
  });

  it('should handle invalid input syntax with error diagnostics', async () => {
    const result = await dataFormatStudio.execute({
      sourceText: '{invalid JSON string}',
      sourceFormat: 'json',
      targetFormat: 'yaml',
      operation: 'format',
    });

    expect(result.isValid).toBe(false);
    expect(result.error).toBeTruthy();
    expect(result.output).toBe('');
  });
});
