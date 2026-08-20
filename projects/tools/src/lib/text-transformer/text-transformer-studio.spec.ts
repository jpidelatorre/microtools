import { describe, it, expect } from 'vitest';
import { textTransformerStudio } from './text-transformer-studio';

describe('textTransformerStudio Microtool', () => {
  it('should have valid metadata and input schema', () => {
    expect(textTransformerStudio.id).toBe('text-transformer-studio');
    expect(textTransformerStudio.name).toBe('Text Transformer & Decoder');
    expect(textTransformerStudio.category).toBe('text');
    expect(textTransformerStudio.workspaceType).toBe('dual-editor');
  });

  it('should transform case accurately', async () => {
    const result = await textTransformerStudio.execute({
      inputText: 'hello world',
      transformCategory: 'case',
      caseType: 'camel',
    });

    expect(result.isValid).toBe(true);
    expect(result.output).toBe('helloWorld');
  });

  it('should encode and decode Base64', async () => {
    const encResult = await textTransformerStudio.execute({
      inputText: 'Hello World',
      transformCategory: 'codec',
      codecType: 'base64',
      codecDirection: 'encode',
    });

    expect(encResult.output).toBe('SGVsbG8gV29ybGQ=');

    const decResult = await textTransformerStudio.execute({
      inputText: 'SGVsbG8gV29ybGQ=',
      transformCategory: 'codec',
      codecType: 'base64',
      codecDirection: 'decode',
    });

    expect(decResult.output).toBe('Hello World');
  });

  it('should inspect JWT token', async () => {
    const sampleToken =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

    const result = await textTransformerStudio.execute({
      inputText: sampleToken,
      transformCategory: 'jwt',
    });

    expect(result.isValid).toBe(true);
    expect(result.output).toContain('John Doe');
    expect(result.jwtDetails).toBeDefined();
    expect(result.jwtDetails?.header['alg']).toBe('HS256');
  });
});
