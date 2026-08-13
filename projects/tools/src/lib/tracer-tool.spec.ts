import { describe, it, expect } from 'vitest';
import { tracerTool } from './tracer-tool';

describe('tracerTool', () => {
  it('should have valid MicrotoolDefinition metadata', () => {
    expect(tracerTool.id).toBe('tracer-text-tool');
    expect(tracerTool.name).toBe('Tracer Text Tool');
    expect(tracerTool.category).toBe('text');
    expect(tracerTool.inputs.length).toBeGreaterThan(0);
    expect(tracerTool.outputs.length).toBeGreaterThan(0);
  });

  it('should transform input text to uppercase and return length', async () => {
    const result = await tracerTool.execute({ input: 'hello world' });
    expect(result).toEqual({
      uppercase: 'HELLO WORLD',
      length: 11,
    });
  });

  it('should handle empty input gracefully', async () => {
    const result = await tracerTool.execute({ input: '' });
    expect(result).toEqual({
      uppercase: '',
      length: 0,
    });
  });
});
