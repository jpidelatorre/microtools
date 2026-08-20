import { describe, it, expect } from 'vitest';
import { dataFormatStudio } from './data-format-studio';

describe('dataFormatStudio Microtool', () => {
  it('should have valid MicrotoolDefinition metadata', () => {
    expect(dataFormatStudio.id).toBe('text-data-studio');
    expect(dataFormatStudio.name).toBe('Data Format Studio');
    expect(dataFormatStudio.category).toBe('text');
    expect(dataFormatStudio.workspaceType).toBe('dual-editor');
    expect(dataFormatStudio.inputs.length).toBeGreaterThan(0);
    expect(dataFormatStudio.outputs.length).toBeGreaterThan(0);
  });

  it('should format JSON input by default', async () => {
    const result = await dataFormatStudio.execute({
      sourceText: '{"title":"Microtools","version":1}',
      sourceFormat: 'json',
      targetFormat: 'json',
      operation: 'format',
      indentSize: 2,
    });

    expect(result.isValid).toBe(true);
    expect(result.output).toContain('  "title": "Microtools"');
    expect(result.parsedData).toEqual({ title: 'Microtools', version: 1 });
  });

  it('should auto-detect XML input and format', async () => {
    const result = await dataFormatStudio.execute({
      sourceText: '<root><item>AutoDetected</item></root>',
      sourceFormat: 'auto',
      targetFormat: 'xml',
      operation: 'format',
    });

    expect(result.isValid).toBe(true);
    expect(result.detectedFormat).toBe('xml');
    expect(result.output).toContain('<root>');
  });

  it('should auto-detect YAML input and convert to JSON', async () => {
    const result = await dataFormatStudio.execute({
      sourceText: 'name: Microtools\nversion: 1\n',
      sourceFormat: 'auto',
      targetFormat: 'json',
      operation: 'convert',
    });

    expect(result.isValid).toBe(true);
    expect(result.detectedFormat).toBe('yaml');
    expect(result.output).toContain('"name": "Microtools"');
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

  it('should minify YAML input to compact flow format when targetFormat is yaml', async () => {
    const result = await dataFormatStudio.execute({
      sourceText: 'title: Microtools\nversion: 1\n',
      sourceFormat: 'yaml',
      targetFormat: 'yaml',
      operation: 'minify',
    });

    expect(result.isValid).toBe(true);
    expect(result.output.trim()).toBe('{ title: Microtools, version: 1 }');
  });

  it('should minify XML input without whitespace when targetFormat is xml', async () => {
    const result = await dataFormatStudio.execute({
      sourceText: '<root>\n  <title>Microtools</title>\n  <version>1</version>\n</root>',
      sourceFormat: 'xml',
      targetFormat: 'xml',
      operation: 'minify',
    });

    expect(result.isValid).toBe(true);
    expect(result.output).toBe('<root><title>Microtools</title><version>1</version></root>');
  });

  it('should convert and minify across formats (e.g. JSON to compact YAML)', async () => {
    const result = await dataFormatStudio.execute({
      sourceText: '{"title": "Microtools", "version": 1}',
      sourceFormat: 'json',
      targetFormat: 'yaml',
      operation: 'minify',
    });

    expect(result.isValid).toBe(true);
    expect(result.output.trim()).toBe('{ title: Microtools, version: 1 }');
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
