import { describe, it, expect } from 'vitest';
import { dataFormatStudio } from './data-format-studio';

describe('dataFormatStudio Microtool', () => {
  it('should have valid MicrotoolDefinition metadata and standardized input roles', () => {
    expect(dataFormatStudio.id).toBe('text-data-studio');
    expect(dataFormatStudio.name).toBe('Data Format Studio');
    expect(dataFormatStudio.category).toBe('text');
    expect(dataFormatStudio.workspaceType).toBe('dual-editor');
    expect(dataFormatStudio.languageConfig).toEqual({
      mode: 'dual',
      inputParamId: 'sourceFormat',
      outputParamId: 'targetFormat',
    });
    expect(dataFormatStudio.inputs.length).toBeGreaterThan(0);
    expect(dataFormatStudio.outputs.length).toBeGreaterThan(0);

    const byId = new Map(dataFormatStudio.inputs.map((i) => [i.id, i]));
    expect(byId.get('sourceText')?.role).toBe('primary');
    expect(byId.get('sourceFormat')?.role).toBe('status-bar');
    expect(byId.get('sourceFormat')?.defaultValue).toBe('auto');
    expect(byId.get('sourceFormat')?.options?.map((o) => o.value)).toEqual([
      'auto',
      'json',
      'yaml',
      'toml',
      'xml',
    ]);

    expect(byId.get('targetFormat')?.role).toBe('status-bar');
    expect(byId.get('targetFormat')?.defaultValue).toBe('same');
    expect(byId.get('targetFormat')?.options?.map((o) => o.value)).toEqual([
      'same',
      'json',
      'yaml',
      'toml',
      'xml',
      'tree',
    ]);

    const operation = byId.get('operation');
    expect(operation?.role).toBe('option');
    expect(operation?.ariaLabel).toBe('Data Operation');
    expect(operation?.defaultValue).toBe('format');
    expect(operation?.options?.map((o) => o.value)).toEqual(['format', 'minify']);
    expect(operation?.visibleWhen?.({ targetFormat: 'same' })).toBe(true);
    expect(operation?.visibleWhen?.({ targetFormat: 'json' })).toBe(true);
    expect(operation?.visibleWhen?.({ targetFormat: 'tree' })).toBe(false);

    const indent = byId.get('indentSize');
    expect(indent?.role).toBe('option');
    expect(indent?.type).toBe('select');
    expect(indent?.ariaLabel).toBe('Indent Spaces');
    expect(indent?.options).toEqual([
      { label: '2 Spaces', value: 2 },
      { label: '4 Spaces', value: 4 },
    ]);
    expect(indent?.visibleWhen?.({ targetFormat: 'same', operation: 'format' })).toBe(true);
    expect(indent?.visibleWhen?.({ targetFormat: 'json', operation: 'format' })).toBe(true);
    expect(indent?.visibleWhen?.({ targetFormat: 'json', operation: 'minify' })).toBe(false);
    expect(indent?.visibleWhen?.({ targetFormat: 'tree', operation: 'format' })).toBe(false);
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
    expect(result.data).toEqual({ title: 'Microtools', version: 1 });
    expect(result.languages).toEqual({ input: 'json', output: 'json' });
    expect(result.metadata).toEqual({ detectedFormat: 'json' });
  });

  it('should handle empty input cleanly with execution envelope', async () => {
    const result = await dataFormatStudio.execute({
      sourceText: '   ',
      sourceFormat: 'auto',
      targetFormat: 'json',
      operation: 'format',
    });

    expect(result.isValid).toBe(true);
    expect(result.output).toBe('');
    expect(result.data).toBeNull();
    expect(result.languages).toBeDefined();
    expect(result.metadata?.['detectedFormat']).toBeDefined();
  });

  it('should auto-detect XML input and format', async () => {
    const result = await dataFormatStudio.execute({
      sourceText: '<root><item>AutoDetected</item></root>',
      sourceFormat: 'auto',
      targetFormat: 'xml',
      operation: 'format',
    });

    expect(result.isValid).toBe(true);
    expect(result.metadata?.['detectedFormat']).toBe('xml');
    expect(result.languages).toEqual({ input: 'xml', output: 'xml' });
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
    expect(result.metadata?.['detectedFormat']).toBe('yaml');
    expect(result.languages).toEqual({ input: 'yaml', output: 'json' });
    expect(result.output).toContain('"name": "Microtools"');
  });

  it('should map TOML format to toml editor language', async () => {
    const result = await dataFormatStudio.execute({
      sourceText: 'title = "Microtools"\n',
      sourceFormat: 'toml',
      targetFormat: 'toml',
      operation: 'format',
    });

    expect(result.isValid).toBe(true);
    expect(result.languages).toEqual({ input: 'toml', output: 'toml' });
    expect(result.metadata).toEqual({ detectedFormat: 'toml' });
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
      sourceText: '{\n  "bad": \n}',
      sourceFormat: 'json',
      targetFormat: 'yaml',
      operation: 'format',
    });

    expect(result.isValid).toBe(false);
    expect(result.error).toBeTruthy();
    expect(result.diagnostics).toBeDefined();
    expect(result.diagnostics?.length).toBe(1);
    expect(result.diagnostics?.[0]).toMatchObject({
      severity: 'error',
      source: 'data-format',
      message: result.error,
    });
    expect(result.diagnostics?.[0].line).toBeGreaterThanOrEqual(2);
    expect(result.diagnostics?.[0].column).toBeGreaterThanOrEqual(1);
    expect(result.output).toBe('');
    expect(result.data).toBeNull();
  });

  it('should resolve targetFormat same to detected sourceFormat and preserve TOML comments/order', async () => {
    const tomlInput = '# Keep comment\nsecond = 2\nfirst = { a = 1, b = 2 }\n';
    const result = await dataFormatStudio.execute({
      sourceText: tomlInput,
      sourceFormat: 'auto',
      targetFormat: 'same',
      operation: 'format',
      indentSize: 2,
    });

    expect(result.isValid).toBe(true);
    expect(result.languages).toEqual({ input: 'toml', output: 'toml' });
    expect(result.metadata).toEqual({ detectedFormat: 'toml' });
    expect(result.output).toBe(
      ['# Keep comment', 'second = 2', 'first = {', '  a = 1,', '  b = 2,', '}'].join('\n'),
    );
  });

  it('should gracefully normalize legacy csv formats and legacy tree/convert operations', async () => {
    const csvFallback = await dataFormatStudio.execute({
      sourceText: '{"a":1}',
      sourceFormat: 'csv',
      targetFormat: 'csv',
      operation: 'convert',
    });

    expect(csvFallback.isValid).toBe(true);
    expect(csvFallback.metadata).toEqual({ detectedFormat: 'json' });
    expect(csvFallback.languages).toEqual({ input: 'json', output: 'json' });
    expect(csvFallback.output).toContain('"a": 1');

    const treeFallback = await dataFormatStudio.execute({
      sourceText: '{"a":1}',
      sourceFormat: 'auto',
      targetFormat: 'same',
      operation: 'tree',
    });

    expect(treeFallback.isValid).toBe(true);
    expect(treeFallback.data).toEqual({ a: 1 });
  });
});
