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

  it('should initialize and retrieve tab state with default values', () => {
    expect(service.getTabState('tab-1')).toBeUndefined();

    const state = service.getOrCreateTabState('tab-1', 'diff-studio', {
      values: {
        originalText: 'const a = 1;',
        modifiedText: 'const a = 2;',
        ignoreWhitespace: true,
      },
    });

    expect(state.tabId).toBe('tab-1');
    expect(state.toolId).toBe('diff-studio');
    expect(state.values).toEqual({
      originalText: 'const a = 1;',
      modifiedText: 'const a = 2;',
      ignoreWhitespace: true,
    });
  });

  it('should initialize values to empty object when no defaults are provided', () => {
    const empty = service.getOrCreateTabState('tab-empty', 'text-data-studio');
    expect(empty.values).toEqual({});
  });

  it('should isolate values between separate tab instances of the same tool', () => {
    service.getOrCreateTabState('tab-1', 'diff-studio', {
      values: { originalText: 'Original A', modifiedText: 'Modified A' },
    });
    service.getOrCreateTabState('tab-2', 'diff-studio', {
      values: { originalText: 'Original B', modifiedText: 'Modified B' },
    });

    service.saveTabSnapshot('tab-1', { values: { originalText: 'Original A Updated' } });

    expect(service.getTabState('tab-1')?.values).toEqual({
      originalText: 'Original A Updated',
      modifiedText: 'Modified A',
    });
    expect(service.getTabState('tab-2')?.values).toEqual({
      originalText: 'Original B',
      modifiedText: 'Modified B',
    });
  });

  it('should merge values updates in saveTabSnapshot without losing existing keys', () => {
    service.getOrCreateTabState('tab-1', 'text-data-studio', {
      values: { sourceText: '{"a": 1}', targetFormat: 'yaml', indentSize: 2 },
    });

    service.saveTabSnapshot('tab-1', {
      values: { targetFormat: 'xml' },
    });

    const state = service.getTabState('tab-1');
    expect(state?.values).toEqual({
      sourceText: '{"a": 1}',
      targetFormat: 'xml',
      indentSize: 2,
    });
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
});
