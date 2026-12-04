import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { RetainedTextModel, TabStateRegistryService } from './tab-state-registry.service';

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

  describe('Retained text model registry', () => {
    function createMockModel(
      value = '',
    ): RetainedTextModel & { dispose: ReturnType<typeof vi.fn<() => void>> } {
      return {
        getValue: () => value,
        dispose: vi.fn<() => void>(),
      };
    }

    it('should retain and retrieve models keyed by tabId and slot', () => {
      const inputModel = createMockModel('hello');
      const origModel = createMockModel('left');
      const modModel = createMockModel('right');

      service.setTextModel('tab-1', 'input', inputModel);
      service.setTextModel('tab-2', 'original', origModel);
      service.setTextModel('tab-2', 'modified', modModel);

      expect(service.getTextModel('tab-1', 'input')).toBe(inputModel);
      expect(service.getTextModel('tab-2', 'original')).toBe(origModel);
      expect(service.getTextModel('tab-2', 'modified')).toBe(modModel);
      expect(service.getTextModel('tab-1', 'original')).toBeUndefined();
    });

    it('should dispose previous model when replacing a different model at the same key', () => {
      const first = createMockModel('v1');
      const second = createMockModel('v2');

      service.setTextModel('tab-1', 'input', first);
      service.setTextModel('tab-1', 'input', first);
      expect(first.dispose).not.toHaveBeenCalled();

      service.setTextModel('tab-1', 'input', second);
      expect(first.dispose).toHaveBeenCalledTimes(1);
      expect(service.getTextModel('tab-1', 'input')).toBe(second);
    });

    it('should dispose only the closed tab models on clearTabState()', () => {
      const tab1Orig = createMockModel('a');
      const tab1Mod = createMockModel('b');
      const tab2Input = createMockModel('c');

      service.setTextModel('tab-1', 'original', tab1Orig);
      service.setTextModel('tab-1', 'modified', tab1Mod);
      service.setTextModel('tab-2', 'input', tab2Input);

      service.clearTabState('tab-1');

      expect(tab1Orig.dispose).toHaveBeenCalledTimes(1);
      expect(tab1Mod.dispose).toHaveBeenCalledTimes(1);
      expect(tab2Input.dispose).not.toHaveBeenCalled();
      expect(service.getTextModel('tab-1', 'original')).toBeUndefined();
      expect(service.getTextModel('tab-2', 'input')).toBe(tab2Input);
    });

    it('should dispose all retained models on clearAll() and window beforeunload', () => {
      const m1 = createMockModel('1');
      const m2 = createMockModel('2');

      service.setTextModel('tab-1', 'input', m1);
      service.setTextModel('tab-2', 'input', m2);

      window.dispatchEvent(new Event('beforeunload'));
      expect(m1.dispose).toHaveBeenCalledTimes(1);
      expect(m2.dispose).toHaveBeenCalledTimes(1);
      expect(service.getTextModel('tab-1', 'input')).toBeUndefined();

      const m3 = createMockModel('3');
      service.setTextModel('tab-3', 'input', m3);
      service.clearAll();
      expect(m3.dispose).toHaveBeenCalledTimes(1);
      expect(service.getTextModel('tab-3', 'input')).toBeUndefined();
    });
  });
});
