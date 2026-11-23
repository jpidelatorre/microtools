import { describe, it, expect } from 'vitest';
import { textTransformerStudio } from './text-transformer-studio';

describe('textTransformerStudio Microtool', () => {
  it('should have valid metadata, input roles, and visibility predicates', () => {
    expect(textTransformerStudio.id).toBe('text-transformer-studio');
    expect(textTransformerStudio.name).toBe('Text Transformer & Decoder');
    expect(textTransformerStudio.category).toBe('text');
    expect(textTransformerStudio.workspaceType).toBe('dual-editor');

    const byId = new Map(textTransformerStudio.inputs.map((i) => [i.id, i]));
    expect(byId.get('inputText')?.role).toBe('primary');

    const category = byId.get('transformCategory');
    expect(category?.role).toBe('option');
    expect(category?.ariaLabel).toBe('Transform Category');

    const caseType = byId.get('caseType');
    expect(caseType?.role).toBe('option');
    expect(caseType?.visibleWhen?.({})).toBe(true);
    expect(caseType?.visibleWhen?.({ transformCategory: 'case' })).toBe(true);
    expect(caseType?.visibleWhen?.({ transformCategory: 'codec' })).toBe(false);

    const codecType = byId.get('codecType');
    expect(codecType?.role).toBe('option');
    expect(codecType?.visibleWhen?.({ transformCategory: 'codec' })).toBe(true);
    expect(codecType?.visibleWhen?.({ transformCategory: 'case' })).toBe(false);

    const codecDir = byId.get('codecDirection');
    expect(codecDir?.role).toBe('option');
    expect(codecDir?.ariaLabel).toBe('Codec Direction');
    expect(codecDir?.visibleWhen?.({ transformCategory: 'codec' })).toBe(true);
    expect(codecDir?.visibleWhen?.({ transformCategory: 'jwt' })).toBe(false);
  });

  it('should transform case accurately', async () => {
    const result = await textTransformerStudio.execute({
      inputText: 'hello world',
      transformCategory: 'case',
      caseType: 'camel',
    });

    expect(result.isValid).toBe(true);
    expect(result.output).toBe('helloWorld');
    expect(result.languages).toEqual({ input: 'plaintext', output: 'plaintext' });
  });

  it('should encode and decode Base64', async () => {
    const encResult = await textTransformerStudio.execute({
      inputText: 'Hello World',
      transformCategory: 'codec',
      codecType: 'base64',
      codecDirection: 'encode',
    });

    expect(encResult.isValid).toBe(true);
    expect(encResult.output).toBe('SGVsbG8gV29ybGQ=');
    expect(encResult.languages).toEqual({ input: 'plaintext', output: 'plaintext' });

    const decResult = await textTransformerStudio.execute({
      inputText: 'SGVsbG8gV29ybGQ=',
      transformCategory: 'codec',
      codecType: 'base64',
      codecDirection: 'decode',
    });

    expect(decResult.isValid).toBe(true);
    expect(decResult.output).toBe('Hello World');
  });

  it('should inspect JWT token and return data + json output language', async () => {
    const sampleToken =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

    const result = await textTransformerStudio.execute({
      inputText: sampleToken,
      transformCategory: 'jwt',
    });

    expect(result.isValid).toBe(true);
    expect(result.output).toContain('John Doe');
    expect(result.data).toBeDefined();
    expect(result.data?.header['alg']).toBe('HS256');
    expect(result.languages).toEqual({ input: 'plaintext', output: 'json' });
  });
});
