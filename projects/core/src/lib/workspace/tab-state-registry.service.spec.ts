import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { TabStateRegistryService } from './tab-state-registry.service';

describe('TabStateRegistryService', () => {
  let service: TabStateRegistryService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [TabStateRegistryService],
    });
    service = TestBed.inject(TabStateRegistryService);
  });

  it('should initialize and retrieve tab state with defaults', () => {
    expect(service.getTabState('tab-1')).toBeUndefined();

    const state = service.getOrCreateTabState('tab-1', 'diff-studio', {
      inputText: 'const a = 1;',
      modifiedText: 'const a = 2;',
      options: { ignoreWhitespace: true },
    });

    expect(state.tabId).toBe('tab-1');
    expect(state.toolId).toBe('diff-studio');
    expect(state.inputText).toBe('const a = 1;');
    expect(state.modifiedText).toBe('const a = 2;');
    expect(state.options['ignoreWhitespace']).toBe(true);
  });

  it('should preserve isolated states between multiple instances of the same tool', () => {
    const tab1 = service.getOrCreateTabState('tab-1', 'diff-studio', {
      inputText: 'Original A',
      modifiedText: 'Modified A',
    });

    const tab2 = service.getOrCreateTabState('tab-2', 'diff-studio', {
      inputText: 'Original B',
      modifiedText: 'Modified B',
    });

    service.saveTabSnapshot('tab-1', { inputText: 'Original A Updated' });

    expect(service.getTabState('tab-1')?.inputText).toBe('Original A Updated');
    expect(service.getTabState('tab-2')?.inputText).toBe('Original B');
  });

  it('should merge partial updates when saving snapshot', () => {
    service.getOrCreateTabState('tab-1', 'text-data-studio', {
      inputText: '{"a": 1}',
      options: { targetFormat: 'yaml', indentSize: 2 },
    });

    service.saveTabSnapshot('tab-1', {
      options: { targetFormat: 'xml' },
    });

    const state = service.getTabState('tab-1');
    expect(state?.inputText).toBe('{"a": 1}');
    expect(state?.options['targetFormat']).toBe('xml');
    expect(state?.options['indentSize']).toBe(2);
  });

  it('should cache and restore Monaco view state objects', () => {
    const mockViewState = { cursor: { lineNumber: 10, column: 5 }, scroll: 150 };
    service.saveTabSnapshot('tab-1', {
      toolId: 'diff-studio',
      editorViewState: mockViewState,
    });

    expect(service.getTabState('tab-1')?.editorViewState).toEqual(mockViewState);
  });

  it('should clear individual tab state and clear all states', () => {
    service.getOrCreateTabState('tab-1', 'tool-1');
    service.getOrCreateTabState('tab-2', 'tool-2');

    service.clearTabState('tab-1');
    expect(service.getTabState('tab-1')).toBeUndefined();
    expect(service.getTabState('tab-2')).toBeDefined();

    service.clearAll();
    expect(service.getTabState('tab-2')).toBeUndefined();
  });

  it('should initialize values to empty object or defaults in getOrCreateTabState', () => {
    const empty = service.getOrCreateTabState('tab-empty', 'text-data-studio');
    expect(empty.values).toEqual({});

    const seeded = service.getOrCreateTabState('tab-seeded', 'text-data-studio', {
      values: { sourceText: '{"a":1}', indentSize: 4 },
    });
    expect(seeded.values).toEqual({ sourceText: '{"a":1}', indentSize: 4 });
  });

  it('should merge values updates in saveTabSnapshot without losing existing keys', () => {
    service.getOrCreateTabState('tab-1', 'text-data-studio', {
      values: { sourceText: '{"a":1}', targetFormat: 'yaml', indentSize: 2 },
    });

    service.saveTabSnapshot('tab-1', {
      values: { targetFormat: 'xml' },
    });

    const state = service.getTabState('tab-1');
    expect(state?.values).toEqual({
      sourceText: '{"a":1}',
      targetFormat: 'xml',
      indentSize: 2,
    });
  });

  it('should isolate values between separate tab instances', () => {
    service.getOrCreateTabState('tab-1', 'diff-studio', {
      values: { originalText: 'A1', modifiedText: 'B1' },
    });
    service.getOrCreateTabState('tab-2', 'diff-studio', {
      values: { originalText: 'A2', modifiedText: 'B2' },
    });

    service.saveTabSnapshot('tab-1', { values: { originalText: 'A1-edited' } });

    expect(service.getTabState('tab-1')?.values).toEqual({
      originalText: 'A1-edited',
      modifiedText: 'B1',
    });
    expect(service.getTabState('tab-2')?.values).toEqual({
      originalText: 'A2',
      modifiedText: 'B2',
    });
  });
});
