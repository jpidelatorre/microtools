import { describe, it, expect } from 'vitest';
import { MicrotoolDefinition } from './models';

describe('MicrotoolDefinition', () => {
  it('should allow valid tool definition structures', () => {
    const tool: MicrotoolDefinition = {
      id: 'test-tool',
      name: 'Test Tool',
      category: 'text',
      description: 'A test tool',
      icon: 'code',
      tags: ['test'],
      inputs: [],
      outputs: [],
      execute: () => ({ success: true }),
    };
    expect(tool.id).toBe('test-tool');
    expect(tool.execute({})).toEqual({ success: true });
  });
});
