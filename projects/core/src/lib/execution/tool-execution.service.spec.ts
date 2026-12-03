import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import { ToolExecutionService, ToolExecutionRun } from './tool-execution.service';

describe('ToolExecutionService', () => {
  let service: ToolExecutionService;

  const syncTool: MicrotoolDefinition = {
    id: 'sync-tool',
    name: 'Sync Tool',
    category: 'text',
    description: 'Synchronous test tool',
    icon: 'zap',
    tags: [],
    workspaceType: 'dual-editor',
    inputs: [
      {
        id: 'source',
        label: 'Source',
        type: 'code',
        role: 'primary',
        defaultValue: 'hello',
        language: 'json',
      },
      { id: 'upper', label: 'Uppercase', type: 'boolean', role: 'option', defaultValue: false },
    ],
    outputs: [{ id: 'out', label: 'Output', type: 'code', language: 'yaml' }],
    execute: (inputs: Record<string, unknown>) => {
      const text = String(inputs['source'] ?? '');
      if (text === 'THROW') {
        throw new Error('Boom sync');
      }
      return {
        output: inputs['upper'] ? text.toUpperCase() : text,
        isValid: true,
      };
    },
  };

  const diffTool: MicrotoolDefinition = {
    id: 'diff-tool',
    name: 'Diff Tool',
    category: 'text',
    description: 'Dual input diff tool',
    icon: 'git-compare',
    tags: [],
    workspaceType: 'diff-editor',
    inputs: [
      { id: 'left', label: 'Left', type: 'code', role: 'primary', defaultValue: 'A' },
      { id: 'right', label: 'Right', type: 'code', role: 'secondary', defaultValue: 'B' },
      {
        id: 'ignoreCase',
        label: 'Ignore Case',
        type: 'boolean',
        role: 'option',
        defaultValue: true,
      },
    ],
    outputs: [{ id: 'summary', label: 'Summary', type: 'text' }],
    execute: (inputs: Record<string, unknown>) => ({
      output: `${inputs['left']}|${inputs['right']}`,
      isValid: true,
      languages: { input: 'typescript', output: 'markdown' },
    }),
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ToolExecutionService],
    });
    service = TestBed.inject(ToolExecutionService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should initialize with empty default signals', () => {
    expect(service.activeTool()).toBeNull();
    expect(service.values()).toEqual({});
    expect(service.result()).toEqual({ output: '', isValid: true });
    expect(service.isExecuting()).toBe(false);
    expect(service.lastDurationMs()).toBe(0);
    expect(service.inputLanguage()).toBe('plaintext');
    expect(service.outputLanguage()).toBe('plaintext');
    expect(service.lastCompletedRun()).toBeNull();
  });

  it('should load a tool with defaults, merge initialValues, and execute synchronously', () => {
    service.loadTool(syncTool);

    expect(service.activeTool()?.id).toBe('sync-tool');
    expect(service.values()).toEqual({ source: 'hello', upper: false });
    expect(service.result().output).toBe('hello');
    expect(service.result().isValid).toBe(true);
    expect(service.isExecuting()).toBe(false);
    expect(service.inputLanguage()).toBe('plaintext');
    expect(service.outputLanguage()).toBe('plaintext');
    expect(service.lastCompletedRun()?.toolId).toBe('sync-tool');

    service.loadTool(syncTool, { upper: true });
    expect(service.values()).toEqual({ source: 'hello', upper: true });
    expect(service.result().output).toBe('HELLO');
  });

  it('should reset all signals when loadTool(null) is called', () => {
    service.loadTool(syncTool);
    expect(service.result().output).toBe('hello');

    service.loadTool(null);
    expect(service.activeTool()).toBeNull();
    expect(service.values()).toEqual({});
    expect(service.result()).toEqual({ output: '', isValid: true });
    expect(service.isExecuting()).toBe(false);
    expect(service.lastDurationMs()).toBe(0);
    expect(service.lastCompletedRun()).toBeNull();
  });

  it('should update values with setValue and patchValues and return shallow copy from getSnapshot', () => {
    service.loadTool(syncTool);

    service.setValue('source', 'world');
    expect(service.result().output).toBe('world');

    service.patchValues({ source: 'patched', upper: true });
    expect(service.result().output).toBe('PATCHED');

    const snapshot = service.getSnapshot();
    expect(snapshot).toEqual({ source: 'patched', upper: true });
    snapshot['source'] = 'mutated-outside';
    expect(service.values()['source']).toBe('patched');
  });

  it('should clear primary and secondary inputs while preserving option values', () => {
    service.loadTool(diffTool);
    expect(service.result().output).toBe('A|B');

    service.clearPrimaryInputs();
    expect(service.values()).toEqual({ left: '', right: '', ignoreCase: true });
    expect(service.result().output).toBe('|');
  });

  it('should swap primary and secondary inputs when both exist and no-op otherwise', () => {
    service.loadTool(diffTool);
    service.swapPrimarySecondaryInputs();
    expect(service.values()['left']).toBe('B');
    expect(service.values()['right']).toBe('A');
    expect(service.result().output).toBe('B|A');

    service.loadTool(syncTool);
    service.swapPrimarySecondaryInputs();
    expect(service.values()['source']).toBe('hello');
  });

  it('should prefer result.languages in dual mode and preserve non-plaintext output language in single mode', () => {
    const dualTool: MicrotoolDefinition = {
      ...diffTool,
      languageConfig: { mode: 'dual', inputParamId: 'left', outputParamId: 'right' },
    };
    service.loadTool(dualTool);
    expect(service.inputLanguage()).toBe('typescript');
    expect(service.outputLanguage()).toBe('markdown');

    const singleWithJsonOutput: MicrotoolDefinition = {
      ...syncTool,
      execute: () => ({
        output: '{}',
        isValid: true,
        languages: { input: 'plaintext', output: 'json' },
      }),
    };
    service.loadTool(singleWithJsonOutput);
    expect(service.inputLanguage()).toBe('plaintext');
    expect(service.outputLanguage()).toBe('json');
  });

  it('should notify onRunComplete listeners and support unsubscribing', () => {
    const runs: ToolExecutionRun[] = [];
    const unsubscribe = service.onRunComplete((run) => runs.push(run));

    service.loadTool(syncTool);
    expect(runs.length).toBe(1);
    expect(runs[0].result.output).toBe('hello');

    unsubscribe();
    service.setValue('source', 'after-unsub');
    expect(runs.length).toBe(1);
  });

  it('should catch synchronous execution errors into invalid result', () => {
    service.loadTool(syncTool, { source: 'THROW' });

    expect(service.result().isValid).toBe(false);
    expect(service.result().output).toBe('');
    expect(service.result().error).toBe('Boom sync');
  });

  it('should handle async execution, abort stale runs, and ignore outdated resolutions', async () => {
    const resolvers: Array<(val: { output: string; isValid: boolean }) => void> = [];
    const abortedFlags: boolean[] = [];

    const asyncTool: MicrotoolDefinition = {
      id: 'async-tool',
      name: 'Async Tool',
      category: 'web',
      description: 'Async test tool',
      icon: 'clock',
      tags: [],
      inputs: [
        { id: 'query', label: 'Query', type: 'text', role: 'primary', defaultValue: 'first' },
      ],
      outputs: [{ id: 'out', label: 'Out', type: 'text' }],
      execute: (_inputs, context) => {
        const idx = abortedFlags.length;
        abortedFlags.push(false);
        context?.signal?.addEventListener('abort', () => {
          abortedFlags[idx] = true;
        });
        return new Promise((resolve) => {
          resolvers.push(resolve);
        });
      },
    };

    service.loadTool(asyncTool);
    expect(service.isExecuting()).toBe(true);
    expect(resolvers.length).toBe(1);

    // Trigger second run before first completes
    service.setValue('query', 'second');
    expect(abortedFlags[0]).toBe(true);
    expect(abortedFlags[1]).toBe(false);
    expect(resolvers.length).toBe(2);

    // Resolve stale first run: should be ignored
    resolvers[0]({ output: 'stale-first', isValid: true });
    await Promise.resolve();
    expect(service.isExecuting()).toBe(true);
    expect(service.result().output).toBe('');

    // Resolve latest second run
    resolvers[1]({ output: 'fresh-second', isValid: true });
    await Promise.resolve();
    expect(service.isExecuting()).toBe(false);
    expect(service.result().output).toBe('fresh-second');
  });

  it('should catch rejected async executions into invalid result', async () => {
    const failingAsyncTool: MicrotoolDefinition = {
      id: 'fail-async',
      name: 'Fail Async',
      category: 'web',
      description: 'Rejects',
      icon: 'alert',
      tags: [],
      inputs: [{ id: 'query', label: 'Query', type: 'text', role: 'primary', defaultValue: 'go' }],
      outputs: [{ id: 'out', label: 'Out', type: 'text' }],
      execute: () => Promise.reject(new Error('Network offline')),
    };

    service.loadTool(failingAsyncTool);
    expect(service.isExecuting()).toBe(true);

    await Promise.resolve();
    await Promise.resolve();

    expect(service.isExecuting()).toBe(false);
    expect(service.result().isValid).toBe(false);
    expect(service.result().error).toBe('Network offline');
  });

  it('should debounce execution when tool.debounceMs > 0 and cancel pending timer on loadTool(null)', () => {
    vi.useFakeTimers();
    const executeSpy = vi.fn((inputs: Record<string, unknown>) => ({
      output: String(inputs['query'] ?? ''),
      isValid: true,
    }));

    const debouncedTool: MicrotoolDefinition = {
      id: 'debounced-tool',
      name: 'Debounced Tool',
      category: 'text',
      description: 'Debounced',
      icon: 'clock',
      tags: [],
      debounceMs: 150,
      inputs: [
        { id: 'query', label: 'Query', type: 'text', role: 'primary', defaultValue: 'init' },
      ],
      outputs: [{ id: 'out', label: 'Out', type: 'text' }],
      execute: executeSpy,
    };

    service.loadTool(debouncedTool);
    expect(executeSpy).not.toHaveBeenCalled();

    service.setValue('query', 'a');
    vi.advanceTimersByTime(100);
    expect(executeSpy).not.toHaveBeenCalled();

    service.setValue('query', 'ab');
    vi.advanceTimersByTime(149);
    expect(executeSpy).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(executeSpy).toHaveBeenCalledTimes(1);
    expect(service.result().output).toBe('ab');

    // Pending timer cancelled on loadTool(null)
    service.setValue('query', 'abc');
    service.loadTool(null);
    vi.advanceTimersByTime(200);
    expect(executeSpy).toHaveBeenCalledTimes(1);
  });

  it('should reset isExecuting to false during debounce after cancelling an in-flight async run', async () => {
    vi.useFakeTimers();
    const resolvers: Array<(val: { output: string; isValid: boolean }) => void> = [];

    const debouncedAsyncTool: MicrotoolDefinition = {
      id: 'debounced-async-tool',
      name: 'Debounced Async Tool',
      category: 'web',
      description: 'Debounced async',
      icon: 'clock',
      tags: [],
      debounceMs: 150,
      inputs: [
        { id: 'query', label: 'Query', type: 'text', role: 'primary', defaultValue: 'first' },
      ],
      outputs: [{ id: 'out', label: 'Out', type: 'text' }],
      execute: () =>
        new Promise((resolve) => {
          resolvers.push(resolve);
        }),
    };

    service.loadTool(debouncedAsyncTool);
    vi.advanceTimersByTime(150);
    expect(service.isExecuting()).toBe(true);
    expect(resolvers.length).toBe(1);

    // Updating a value cancels the in-flight async run and starts a new debounce timer
    service.setValue('query', 'second');
    expect(service.isExecuting()).toBe(false);

    // Waiting inside debounce window should remain false
    vi.advanceTimersByTime(100);
    expect(service.isExecuting()).toBe(false);

    // Once debounce fires, the new async run starts
    vi.advanceTimersByTime(50);
    expect(service.isExecuting()).toBe(true);
    expect(resolvers.length).toBe(2);

    resolvers[1]({ output: 'done', isValid: true });
    await Promise.resolve();
    expect(service.isExecuting()).toBe(false);
    expect(service.result().output).toBe('done');
  });

  it('should report hasPrimaryInputContent accurately across tool states', () => {
    expect(service.hasPrimaryInputContent()).toBe(false);

    service.loadTool(syncTool);
    expect(service.hasPrimaryInputContent()).toBe(true);

    service.clearPrimaryInputs();
    expect(service.hasPrimaryInputContent()).toBe(false);

    service.setValue('upper', true);
    expect(service.hasPrimaryInputContent()).toBe(false);

    service.loadTool(diffTool, { left: '', right: 'B' });
    expect(service.hasPrimaryInputContent()).toBe(true);

    service.clearPrimaryInputs();
    expect(service.hasPrimaryInputContent()).toBe(false);
  });

  it('setSelectedLanguage updates language without re-running tool.execute() and notifies listeners', () => {
    const executeSpy = vi.fn(() => ({ output: 'ok', isValid: true }));
    const tool: MicrotoolDefinition = {
      ...syncTool,
      execute: executeSpy,
    };

    service.loadTool(tool);
    expect(executeSpy).toHaveBeenCalledTimes(1);

    const langEvents: string[] = [];
    service.onLanguageChange((lang) => langEvents.push(lang));

    service.setSelectedLanguage('typescript');
    expect(executeSpy).toHaveBeenCalledTimes(1);
    expect(service.inputLanguage()).toBe('typescript');
    expect(service.outputLanguage()).toBe('typescript');
    expect(langEvents).toEqual(['typescript']);
    expect(service.statusBarLanguageState()).toEqual({
      mode: 'single',
      selected: 'typescript',
      resolved: 'typescript',
      isAutoDetected: false,
    });

    service.setSelectedLanguage('auto');
    expect(executeSpy).toHaveBeenCalledTimes(1);
    expect(langEvents).toEqual(['typescript', 'auto']);
  });

  it('debounces incremental typing at 250ms and runs immediate detection on paste or clear', () => {
    vi.useFakeTimers();

    const plainTool: MicrotoolDefinition = {
      id: 'plain-tool',
      name: 'Plain Tool',
      category: 'text',
      description: 'Test',
      icon: 'code',
      tags: [],
      inputs: [
        { id: 'inputText', label: 'Input', type: 'code', role: 'primary', defaultValue: '' },
      ],
      outputs: [{ id: 'out', label: 'Out', type: 'text' }],
      execute: () => ({ output: '', isValid: true }),
    };

    service.loadTool(plainTool);
    expect(service.inputLanguage()).toBe('plaintext');

    // Large paste (>= 20 chars) triggers immediate detection
    service.setValue('inputText', '{"hello": "world", "count": 42}');
    expect(service.inputLanguage()).toBe('json');

    // Clear to empty triggers immediate fallback to plaintext
    service.setValue('inputText', '');
    expect(service.inputLanguage()).toBe('plaintext');

    // Incremental typing (< 20 chars) is debounced at 250ms
    service.setValue('inputText', '{"a": 1}');
    expect(service.inputLanguage()).toBe('plaintext');

    vi.advanceTimersByTime(249);
    expect(service.inputLanguage()).toBe('plaintext');

    vi.advanceTimersByTime(1);
    expect(service.inputLanguage()).toBe('json');
  });

  it('falls back to secondary pane in two-pane tools when primary is empty or plaintext', () => {
    const twoPaneTool: MicrotoolDefinition = {
      ...diffTool,
      inputs: [
        { id: 'left', label: 'Left', type: 'code', role: 'primary', defaultValue: '' },
        {
          id: 'right',
          label: 'Right',
          type: 'code',
          role: 'secondary',
          defaultValue: '{"ok": true}',
        },
      ],
    };

    service.loadTool(twoPaneTool);
    expect(service.inputLanguage()).toBe('json');
  });

  it('exposes statusBarLanguageState for none and dual modes', () => {
    const noneTool: MicrotoolDefinition = {
      ...syncTool,
      languageConfig: { mode: 'none' },
    };
    service.loadTool(noneTool);
    expect(service.statusBarLanguageState()).toEqual({ mode: 'none' });

    const dualTool: MicrotoolDefinition = {
      id: 'dual-tool',
      name: 'Dual Tool',
      category: 'text',
      description: 'Dual',
      icon: 'code',
      tags: [],
      languageConfig: { mode: 'dual', inputParamId: 'sourceFormat', outputParamId: 'targetFormat' },
      inputs: [
        { id: 'sourceText', label: 'Source', type: 'code', role: 'primary', defaultValue: '{}' },
        {
          id: 'sourceFormat',
          label: 'Input Format',
          type: 'select',
          role: 'status-bar',
          defaultValue: 'auto',
          options: [
            { label: '⚡ Auto-Detect', value: 'auto' },
            { label: 'JSON', value: 'json' },
          ],
        },
        {
          id: 'targetFormat',
          label: 'Output Format',
          type: 'select',
          role: 'status-bar',
          defaultValue: 'same',
          options: [
            { label: 'Same as Input', value: 'same' },
            { label: 'YAML', value: 'yaml' },
          ],
        },
      ],
      outputs: [{ id: 'out', label: 'Out', type: 'code' }],
      execute: () => ({
        output: '{}',
        isValid: true,
        languages: { input: 'json', output: 'json' },
      }),
    };

    service.loadTool(dualTool);
    expect(service.statusBarLanguageState()).toEqual({
      mode: 'dual',
      inputParamId: 'sourceFormat',
      outputParamId: 'targetFormat',
      inputSelected: 'auto',
      inputResolved: 'json',
      isInputAutoDetected: true,
      outputSelected: 'same',
      outputResolved: 'json',
      inputOptions: [
        { id: 'auto', label: '⚡ Auto-Detect' },
        { id: 'json', label: 'JSON' },
      ],
      outputOptions: [
        { id: 'same', label: 'Same as Input' },
        { id: 'yaml', label: 'YAML' },
      ],
    });
  });
});
