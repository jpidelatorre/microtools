import { describe, it, expect } from 'vitest';
import { tracerTool } from './tracer-tool';

describe('tracerTool', () => {
  it('should have valid MicrotoolDefinition metadata and primary input role', () => {
    expect(tracerTool.id).toBe('tracer-text-tool');
    expect(tracerTool.name).toBe('Tracer Text Tool');
    expect(tracerTool.category).toBe('text');
    expect(tracerTool.inputs.length).toBeGreaterThan(0);
    expect(tracerTool.inputs[0].role).toBe('primary');
    expect(tracerTool.outputs.length).toBeGreaterThan(0);
  });

  it('should transform input text to uppercase and return MicrotoolExecutionResult', async () => {
    const result = await tracerTool.execute({ input: 'hello world' });
    const expectedData = {
      uppercase: 'HELLO WORLD',
      length: 11,
    };
    expect(result).toEqual({
      output: JSON.stringify(expectedData, null, 2),
      isValid: true,
      data: expectedData,
      languages: { input: 'plaintext', output: 'json' },
    });
  });

  it('should handle empty input gracefully', async () => {
    const result = await tracerTool.execute({ input: '' });
    const expectedData = {
      uppercase: '',
      length: 0,
    };
    expect(result).toEqual({
      output: JSON.stringify(expectedData, null, 2),
      isValid: true,
      data: expectedData,
      languages: { input: 'plaintext', output: 'json' },
    });
  });
});
