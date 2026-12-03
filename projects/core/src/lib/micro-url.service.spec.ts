import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import { MicroUrlService, ToolStatePayload } from './micro-url.service';

describe('MicroUrlService', () => {
  let service: MicroUrlService;

  const samplePayload: ToolStatePayload = {
    toolId: 'tracer-text-tool',
    inputs: { input: 'hello compressed world', flag: true, count: 42 },
  };

  const mockDataTool: MicrotoolDefinition = {
    id: 'text-data-studio',
    name: 'Data Format Studio',
    category: 'text',
    description: 'Test tool',
    icon: 'file-code',
    tags: [],
    workspaceType: 'dual-editor',
    inputs: [
      { id: 'sourceText', label: 'Source', type: 'code', role: 'primary', defaultValue: '{}' },
      { id: 'targetFormat', label: 'Target', type: 'select', role: 'option', defaultValue: 'json' },
    ],
    outputs: [{ id: 'output', label: 'Out', type: 'code' }],
    execute: () => ({ output: '', isValid: true }),
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [MicroUrlService],
    });
    service = TestBed.inject(MicroUrlService);
  });

  it('should compress and decompress a tool state payload accurately', () => {
    const compressed = service.compressState(samplePayload);
    expect(typeof compressed).toBe('string');
    expect(compressed.length).toBeGreaterThan(0);

    const restored = service.decompressState(compressed);
    expect(restored).toEqual(samplePayload);
  });

  it('should create a shareable URL containing the tool id and hash payload', () => {
    const url = service.createShareUrl(samplePayload, 'https://microtools.dev');
    expect(url).toContain('https://microtools.dev');
    expect(url).toContain('#/tool/tracer-text-tool');
    expect(url).toContain('s=');
  });

  it('should restore payload from a URL hash string', () => {
    const compressed = service.compressState(samplePayload);
    const hash = `#/tool/tracer-text-tool?s=${compressed}`;

    const restored = service.restoreFromHash(hash);
    expect(restored).toEqual(samplePayload);
  });

  it('should return null for malformed or invalid hash payloads', () => {
    expect(service.restoreFromHash('')).toBeNull();
    expect(service.restoreFromHash('#/tool/unknown')).toBeNull();
    expect(service.restoreFromHash('#/tool/tracer?s=invalid!!!corrupted')).toBeNull();
  });

  it('should merge payload.options and payload.inputs with inputs taking precedence', () => {
    const normalized = service.normalizeInputsForTool(mockDataTool, {
      toolId: 'text-data-studio',
      options: { targetFormat: 'yaml', indentSize: 2 },
      inputs: { sourceText: '{"ok":true}', targetFormat: 'xml' },
    });

    expect(normalized['sourceText']).toBe('{"ok":true}');
    expect(normalized['targetFormat']).toBe('xml');
    expect(normalized['indentSize']).toBe(2);
  });

  it('should map legacy payload.inputs["input"] onto the tool primary param ID when primary param is absent', () => {
    const normalized = service.normalizeInputsForTool(mockDataTool, {
      toolId: 'text-data-studio',
      inputs: { input: '{"legacy":true}', targetFormat: 'yaml' },
    });

    expect(normalized['sourceText']).toBe('{"legacy":true}');
    expect(normalized['targetFormat']).toBe('yaml');
  });

  it('should not overwrite explicit primary param ID with legacy payload.inputs["input"]', () => {
    const normalized = service.normalizeInputsForTool(mockDataTool, {
      toolId: 'text-data-studio',
      inputs: { sourceText: '{"explicit":true}', input: '{"legacy":true}' },
    });

    expect(normalized['sourceText']).toBe('{"explicit":true}');
  });

  it('should round-trip Diff Studio inputs, language, view, and preprocessing options cleanly', () => {
    const diffPayload: ToolStatePayload = {
      toolId: 'diff-studio',
      inputs: {
        originalText: 'const a = 1;\nconst b = 2;',
        modifiedText: 'const a = 1;\nconst b = 3;',
        language: 'typescript',
        inlineView: true,
        ignoreTrimWhitespace: true,
        collapseWhitespace: true,
        ignoreCase: true,
        ignoreEmptyLines: false,
      },
    };

    const shareUrl = service.createShareUrl(diffPayload, 'https://microtools.dev');
    const hash = shareUrl.substring(shareUrl.indexOf('#'));
    const restored = service.restoreFromHash(hash);

    expect(restored).toEqual(diffPayload);
  });

  it('omits language from compressed payload when language is auto, and preserves manual overrides', () => {
    const autoCompressed = service.compressState({
      toolId: 'diff-studio',
      inputs: { originalText: 'a', modifiedText: 'b' },
      language: 'auto',
    });
    expect(service.decompressState(autoCompressed)).toEqual({
      toolId: 'diff-studio',
      inputs: { originalText: 'a', modifiedText: 'b' },
    });

    const manualCompressed = service.compressState({
      toolId: 'diff-studio',
      inputs: { originalText: 'a', modifiedText: 'b' },
      language: 'rust',
    });
    expect(service.decompressState(manualCompressed)).toEqual({
      toolId: 'diff-studio',
      inputs: { originalText: 'a', modifiedText: 'b' },
      language: 'rust',
    });
  });

  it('migrates legacy Diff Studio inputs.language into selectedLanguage and strips language from values', () => {
    const diffToolWithoutLanguageParam: MicrotoolDefinition = {
      id: 'diff-studio',
      name: 'Diff Studio',
      category: 'text',
      description: 'Diff',
      icon: 'git-compare',
      tags: [],
      inputs: [
        { id: 'originalText', label: 'Original', type: 'code', role: 'primary', defaultValue: '' },
        {
          id: 'modifiedText',
          label: 'Modified',
          type: 'code',
          role: 'secondary',
          defaultValue: '',
        },
      ],
      outputs: [{ id: 'summary', label: 'Summary', type: 'text' }],
      execute: () => ({ output: '', isValid: true }),
    };

    const legacyPayload: ToolStatePayload = {
      toolId: 'diff-studio',
      inputs: { originalText: 'a', modifiedText: 'b', language: 'python' },
    };

    const normalized = service.normalizeInputsForTool(diffToolWithoutLanguageParam, legacyPayload);
    expect(normalized).toEqual({ originalText: 'a', modifiedText: 'b' });
    expect('language' in normalized).toBe(false);
    expect(service.extractLanguageForTool(diffToolWithoutLanguageParam, legacyPayload)).toBe(
      'python',
    );
  });
});
