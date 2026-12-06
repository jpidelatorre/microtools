import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import { ToolExecutionService } from '../execution/tool-execution.service';
import { LanguageSelectionService } from './language-selection.service';

describe('LanguageSelectionService', () => {
  let service: LanguageSelectionService;
  let execution: ToolExecutionService;

  const syncTool: MicrotoolDefinition = {
    id: 'sync-tool',
    name: 'Sync Tool',
    category: 'text',
    description: 'Sync test',
    icon: 'zap',
    tags: [],
    inputs: [
      { id: 'source', label: 'Source', type: 'text', role: 'primary', defaultValue: 'hello' },
      { id: 'upper', label: 'Uppercase', type: 'boolean', role: 'option', defaultValue: false },
    ],
    outputs: [{ id: 'out', label: 'Out', type: 'text' }],
    execute: (inputs: Record<string, unknown>) => ({
      output: inputs['upper'] ? String(inputs['source']).toUpperCase() : String(inputs['source']),
      isValid: true,
    }),
  };

  const diffTool: MicrotoolDefinition = {
    id: 'diff-tool',
    name: 'Diff Tool',
    category: 'text',
    description: 'Diff test',
    icon: 'git-compare',
    tags: [],
    workspaceType: 'diff-editor',
    inputs: [
      { id: 'left', label: 'Left', type: 'code', role: 'primary', defaultValue: 'A' },
      { id: 'right', label: 'Right', type: 'code', role: 'secondary', defaultValue: 'B' },
      { id: 'ignoreCase', label: 'Ignore', type: 'boolean', role: 'option', defaultValue: true },
    ],
    outputs: [{ id: 'out', label: 'Out', type: 'text' }],
    execute: () => ({
      output: 'ok',
      isValid: true,
      languages: { input: 'typescript', output: 'markdown' },
    }),
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ToolExecutionService, LanguageSelectionService],
    });
    execution = TestBed.inject(ToolExecutionService);
    service = TestBed.inject(LanguageSelectionService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('manages picker open/close state and target', () => {
    expect(service.isOpen()).toBe(false);
    expect(service.target()).toBe('input');

    service.open('output');
    expect(service.isOpen()).toBe(true);
    expect(service.target()).toBe('output');

    service.close();
    expect(service.isOpen()).toBe(false);
  });

  it('initializes with plaintext and resets when loadTool(null) is called', () => {
    expect(service.inputLanguage()).toBe('plaintext');
    expect(service.outputLanguage()).toBe('plaintext');
    expect(service.statusBarLanguageState()).toEqual({ mode: 'none' });

    execution.loadTool(syncTool);
    expect(service.inputLanguage()).toBe('plaintext');
    expect(service.outputLanguage()).toBe('plaintext');

    execution.loadTool(null);
    expect(service.inputLanguage()).toBe('plaintext');
    expect(service.statusBarLanguageState()).toEqual({ mode: 'none' });
  });

  it('prefers result.languages in dual mode and preserves non-plaintext output language in single mode', () => {
    const dualTool: MicrotoolDefinition = {
      ...diffTool,
      languageConfig: { mode: 'dual', inputParamId: 'left', outputParamId: 'right' },
    };
    execution.loadTool(dualTool);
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
    execution.loadTool(singleWithJsonOutput);
    expect(service.inputLanguage()).toBe('plaintext');
    expect(service.outputLanguage()).toBe('json');
  });

  it('setSelectedLanguage updates language without re-running tool.execute() and notifies listeners', () => {
    const executeSpy = vi.fn(() => ({ output: 'ok', isValid: true }));
    const tool: MicrotoolDefinition = {
      ...syncTool,
      execute: executeSpy,
    };

    execution.loadTool(tool);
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

    execution.loadTool(plainTool);
    expect(service.inputLanguage()).toBe('plaintext');

    // Large paste (>= 20 chars) triggers immediate detection
    execution.setValue('inputText', '{"hello": "world", "count": 42}');
    expect(service.inputLanguage()).toBe('json');

    // Clear to empty triggers immediate fallback to plaintext
    execution.setValue('inputText', '');
    expect(service.inputLanguage()).toBe('plaintext');

    // Incremental typing (< 20 chars) is debounced at 250ms
    execution.setValue('inputText', '{"a": 1}');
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

    execution.loadTool(twoPaneTool);
    expect(service.inputLanguage()).toBe('json');
  });

  it('exposes statusBarLanguageState and dispatches selectLanguage for single and dual modes', () => {
    const noneTool: MicrotoolDefinition = {
      ...syncTool,
      languageConfig: { mode: 'none' },
    };
    execution.loadTool(noneTool);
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

    execution.loadTool(dualTool);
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

    service.open('input');
    service.selectLanguage('json');
    expect(execution.values()['sourceFormat']).toBe('json');

    service.open('output');
    service.selectLanguage('yaml');
    expect(execution.values()['targetFormat']).toBe('yaml');

    // Single mode dispatch
    execution.loadTool(syncTool);
    service.open('input');
    service.selectLanguage('typescript');
    expect(service.selectedLanguage()).toBe('typescript');
    expect(service.inputLanguage()).toBe('typescript');
  });
});
