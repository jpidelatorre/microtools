import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import { ToolRegistryService } from './tool-registry.service';

describe('ToolRegistryService', () => {
  let service: ToolRegistryService;

  const mockTool1: MicrotoolDefinition = {
    id: 'test-json-formatter',
    name: 'JSON Formatter',
    category: 'text',
    description: 'Format and validate JSON payloads',
    icon: 'code',
    tags: ['json', 'format', 'beautify'],
    inputs: [{ id: 'raw', label: 'Raw JSON', type: 'code', language: 'json' }],
    outputs: [{ id: 'formatted', label: 'Formatted JSON', type: 'code', language: 'json' }],
    execute: (inputs) => ({
      output: JSON.stringify(inputs['raw'], null, 2),
      isValid: true,
    }),
  };

  const mockTool2: MicrotoolDefinition = {
    id: 'test-color-lab',
    name: 'Color Lab',
    category: 'web',
    description: 'Convert and inspect colors',
    icon: 'palette',
    tags: ['color', 'hex', 'rgb'],
    inputs: [{ id: 'color', label: 'Color', type: 'text' }],
    outputs: [{ id: 'result', label: 'Result', type: 'text' }],
    execute: (inputs) => ({ output: String(inputs['color'] ?? ''), isValid: true }),
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ToolRegistryService],
    });
    service = TestBed.inject(ToolRegistryService);
  });

  it('should be created with an empty registry', () => {
    expect(service).toBeTruthy();
    expect(service.allTools()).toEqual([]);
  });

  it('should register a tool and retrieve it by id', () => {
    service.registerTool(mockTool1);
    expect(service.getTool('test-json-formatter')).toEqual(mockTool1);
    expect(service.getTool('non-existent')).toBeUndefined();
  });

  it('should reflect registered tools in the reactive allTools signal', () => {
    service.registerTool(mockTool1);
    expect(service.allTools().length).toBe(1);

    service.registerTool(mockTool2);
    expect(service.allTools().length).toBe(2);
    expect(service.allTools()).toContainEqual(mockTool1);
    expect(service.allTools()).toContainEqual(mockTool2);
  });

  it('should filter tools by category', () => {
    service.registerTool(mockTool1);
    service.registerTool(mockTool2);

    const textTools = service.getToolsByCategory('text')();
    const webTools = service.getToolsByCategory('web')();
    const mediaTools = service.getToolsByCategory('media')();

    expect(textTools).toEqual([mockTool1]);
    expect(webTools).toEqual([mockTool2]);
    expect(mediaTools).toEqual([]);
  });

  it('should search tools by name, description, or tags', () => {
    service.registerTool(mockTool1);
    service.registerTool(mockTool2);

    // Search by name
    expect(service.searchTools('JSON')()).toEqual([mockTool1]);
    // Search by tag
    expect(service.searchTools('beautify')()).toEqual([mockTool1]);
    // Search by description
    expect(service.searchTools('inspect')()).toEqual([mockTool2]);
    // Search non-matching
    expect(service.searchTools('unknown query')()).toEqual([]);
    // Empty query returns all tools
    expect(service.searchTools('')().length).toBe(2);
  });
});
