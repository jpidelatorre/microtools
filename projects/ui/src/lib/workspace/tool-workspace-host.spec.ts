import 'fake-indexeddb/auto';
import { Component, input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  LayoutService,
  TabStateRegistryService,
  ToolExecutionService,
  ToolRegistryService,
  WorkspaceSessionService,
} from '@microtools/core';
import { MicrotoolDefinition, MicrotoolExecutionResult } from '@microtools/plugin-sdk';
import { createFakeMonacoHostPorts, FakeMonacoHostEnv } from '../monaco/host/monaco-host.fake';
import { MonacoEditor } from '../monaco/monaco-editor';
import { MonacoLoaderService } from '../monaco/monaco-loader';
import { Shell } from '../shell/shell';
import { ToolUiRegistryService } from './tool-ui-registry.service';
import { ToolWorkspaceHost } from './tool-workspace-host';

@Component({
  selector: 'microtools-test-custom-workspace',
  template: '<div class="custom-workspace-marker">Full Custom Workspace</div>',
})
class TestCustomWorkspaceComponent {}

@Component({
  selector: 'microtools-test-options-extra',
  template: '<span class="options-extra-marker">Extra Badge</span>',
})
class TestOptionsExtraComponent {}

@Component({
  selector: 'microtools-test-custom-output',
  template: '<div class="custom-output-marker">Custom Output: {{ payload() }}</div>',
})
class TestCustomOutputComponent {
  readonly payload = input<string>('');
}

describe('ToolWorkspaceHost', () => {
  let fixture: ComponentFixture<ToolWorkspaceHost>;
  let execution: ToolExecutionService;
  let uiRegistry: ToolUiRegistryService;
  let fakeMonaco: FakeMonacoHostEnv;

  const dualTool: MicrotoolDefinition = {
    id: 'dual-sample',
    name: 'Dual Sample',
    category: 'text',
    description: 'Sample dual-editor tool',
    icon: 'zap',
    tags: [],
    workspaceType: 'dual-editor',
    inputs: [
      {
        id: 'source',
        label: 'Source Input',
        type: 'code',
        language: 'json',
        placeholder: 'Enter JSON...',
        defaultValue: '{"a":1}',
      },
      {
        id: 'mode',
        label: 'Mode',
        type: 'select',
        defaultValue: 'format',
        options: [
          { label: 'Format', value: 'format' },
          { label: 'Tree', value: 'tree' },
        ],
      },
      {
        id: 'indent',
        label: 'Indent Spaces',
        type: 'select',
        defaultValue: 2,
        options: [
          { label: '2 Spaces', value: 2 },
          { label: '4 Spaces', value: 4 },
        ],
        visibleWhen: (vals) => vals['mode'] === 'format',
      },
      {
        id: 'uppercase',
        label: 'Uppercase',
        type: 'boolean',
        defaultValue: false,
      },
      {
        id: 'limit',
        label: 'Limit',
        type: 'number',
        defaultValue: 10,
      },
      {
        id: 'prefix',
        label: 'Prefix',
        type: 'text',
        defaultValue: '',
      },
    ],
    outputs: [{ id: 'out', label: 'Out', type: 'code', language: 'json' }],
    execute: (vals): MicrotoolExecutionResult => {
      const src = String(vals['source'] ?? '');
      if (src === 'INVALID') {
        return { output: '', isValid: false, error: 'Syntax error in input' };
      }
      const text = vals['uppercase'] ? src.toUpperCase() : src;
      return {
        output: `${vals['prefix'] ?? ''}${text}:${vals['indent']}:${vals['limit']}`,
        isValid: true,
        data: { parsed: src },
      };
    },
  };

  const minimalTool: MicrotoolDefinition = {
    id: 'minimal-tool',
    name: 'Minimal Tool',
    category: 'text',
    description: 'No options tool',
    icon: 'zap',
    tags: [],
    workspaceType: 'dual-editor',
    inputs: [
      {
        id: 'input',
        label: 'Input',
        type: 'text',
        defaultValue: 'hello',
      },
    ],
    outputs: [{ id: 'output', label: 'Output', type: 'text' }],
    execute: (vals) => ({ output: String(vals['input'] ?? '').toUpperCase(), isValid: true }),
  };

  const diffTool: MicrotoolDefinition = {
    id: 'diff-sample',
    name: 'Diff Sample',
    category: 'text',
    description: 'Sample diff-editor tool',
    icon: 'diff',
    tags: [],
    workspaceType: 'diff-editor',
    inputs: [
      {
        id: 'original',
        label: 'Original (Before)',
        type: 'code',
        language: 'typescript',
        placeholder: 'Original text/code...',
        defaultValue: 'const a = 1;',
      },
      {
        id: 'modified',
        label: 'Modified (After)',
        type: 'code',
        language: 'typescript',
        placeholder: 'Modified text/code...',
        defaultValue: 'const a = 2;',
      },
      {
        id: 'ignoreWhitespace',
        label: 'Ignore Whitespace',
        type: 'boolean',
        defaultValue: false,
      },
    ],
    outputs: [{ id: 'diff', label: 'Diff', type: 'diff', language: 'typescript' }],
    execute: (vals) => ({
      output: '',
      isValid: true,
      data: {
        original: String(vals['original'] ?? ''),
        modified: String(vals['modified'] ?? ''),
      },
    }),
  };

  beforeEach(async () => {
    localStorage.clear();
    fakeMonaco = createFakeMonacoHostPorts();
    await TestBed.configureTestingModule({
      imports: [ToolWorkspaceHost],
      providers: [
        {
          provide: MonacoLoaderService,
          useValue: { loadMonaco: fakeMonaco.ports.monacoLoader.load },
        },
      ],
    }).compileComponents();

    execution = TestBed.inject(ToolExecutionService);
    uiRegistry = TestBed.inject(ToolUiRegistryService);
    fixture = TestBed.createComponent(ToolWorkspaceHost);
  });

  it('should render nothing when no active tool is loaded', () => {
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.active-tool-workspace')).toBeNull();
  });

  it('should render dual-editor workspace with vertical shell, options, and output', () => {
    execution.loadTool(dualTool);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const workspace = el.querySelector('section.active-tool-workspace');
    expect(workspace).toBeTruthy();
    expect(workspace?.getAttribute('role')).toBe('region');
    expect(workspace?.getAttribute('aria-label')).toBe('Dual Sample workspace');

    const shellContent = el.querySelector('.shell-content');
    expect(shellContent?.classList.contains('layout-side-by-side')).toBe(true);

    const editors = el.querySelectorAll('microtools-monaco-editor');
    expect(editors.length).toBe(2);

    const modeSelect = el.querySelector('select[aria-label="Mode"]') as HTMLSelectElement;
    const indentSelect = el.querySelector(
      'select[aria-label="Indent Spaces"]',
    ) as HTMLSelectElement;
    const checkbox = el.querySelector(
      'input[type="checkbox"][aria-label="Uppercase"]',
    ) as HTMLInputElement;
    const numberInput = el.querySelector(
      'input[type="number"][aria-label="Limit"]',
    ) as HTMLInputElement;
    const textInput = el.querySelector(
      'input[type="text"][aria-label="Prefix"]',
    ) as HTMLInputElement;

    expect(modeSelect).toBeTruthy();
    expect(indentSelect).toBeTruthy();
    expect(checkbox.checked).toBe(false);
    expect(numberInput.value).toBe('10');
    expect(textInput).toBeTruthy();
  });

  it('should render options hint when tool has no option params and no optionsExtraComponent', () => {
    execution.loadTool(minimalTool);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.studio-options-grid')).toBeNull();
    expect(el.querySelector('.options-hint')?.textContent?.trim()).toBe(
      'Live transformation active',
    );
  });

  it('should toggle conditional options with visibleWhen and coerce numeric select/input values', () => {
    execution.loadTool(dualTool);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const indentSelect = el.querySelector(
      'select[aria-label="Indent Spaces"]',
    ) as HTMLSelectElement;
    expect(indentSelect).toBeTruthy();

    // Change numeric select option from 2 to 4
    indentSelect.value = '4';
    indentSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(execution.values()['indent']).toBe(4);
    expect(typeof execution.values()['indent']).toBe('number');

    // Toggle boolean, number, and text option inputs
    const checkbox = el.querySelector(
      'input[type="checkbox"][aria-label="Uppercase"]',
    ) as HTMLInputElement;
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));

    const numberInput = el.querySelector(
      'input[type="number"][aria-label="Limit"]',
    ) as HTMLInputElement;
    numberInput.value = '25';
    numberInput.dispatchEvent(new Event('input'));

    const textInput = el.querySelector(
      'input[type="text"][aria-label="Prefix"]',
    ) as HTMLInputElement;
    textInput.value = '>>';
    textInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(execution.values()['uppercase']).toBe(true);
    expect(execution.values()['limit']).toBe(25);
    expect(execution.values()['prefix']).toBe('>>');
    expect(execution.result().output).toBe('>>{"A":1}:4:25');

    // Switch mode to 'tree' -> Indent Spaces should be hidden by visibleWhen
    const modeSelect = el.querySelector('select[aria-label="Mode"]') as HTMLSelectElement;
    modeSelect.value = 'tree';
    modeSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(el.querySelector('select[aria-label="Indent Spaces"]')).toBeNull();

    // Switch back to 'format' -> Indent Spaces reappears
    modeSelect.value = 'format';
    modeSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(el.querySelector('select[aria-label="Indent Spaces"]')).toBeTruthy();
  });

  it('should propagate primary editor value changes and display error banner when invalid', () => {
    execution.loadTool(dualTool);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.error-banner')).toBeNull();

    const editorDes = fixture.debugElement.queryAll(By.directive(MonacoEditor));
    const primaryEditor = editorDes[0].componentInstance as MonacoEditor;
    primaryEditor.value.set('INVALID');
    fixture.detectChanges();

    const banner = el.querySelector('.error-banner[role="alert"][aria-live="assertive"]');
    expect(banner).toBeTruthy();
    expect(banner?.textContent).toContain('Syntax error in input');

    primaryEditor.value.set('{"ok":true}');
    fixture.detectChanges();
    expect(el.querySelector('.error-banner')).toBeNull();
  });

  it('should not render legacy diff-editor special-case layout in ToolWorkspaceHost', () => {
    execution.loadTool(diffTool);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.diff-dual-inputs')).toBeNull();
    expect(el.querySelector('microtools-monaco-diff')).toBeNull();
    expect(el.querySelector('.shell-content')?.classList.contains('layout-side-by-side')).toBe(
      true,
    );
  });

  it('should support workspaceComponent contribution slot overriding the default shell', () => {
    uiRegistry.register({
      toolId: 'minimal-tool',
      workspaceComponent: TestCustomWorkspaceComponent,
    });

    execution.loadTool(minimalTool);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.active-tool-workspace')).toBeTruthy();
    expect(el.querySelector('.custom-workspace-marker')?.textContent).toContain(
      'Full Custom Workspace',
    );
    expect(el.querySelector('microtools-shell')).toBeNull();
  });

  it('should support optionsExtraComponent contribution slot even when no declared options exist', () => {
    uiRegistry.register({
      toolId: 'minimal-tool',
      optionsExtraComponent: TestOptionsExtraComponent,
    });

    execution.loadTool(minimalTool);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.studio-options-grid')).toBeTruthy();
    expect(el.querySelector('.options-extra-marker')?.textContent).toContain('Extra Badge');
    expect(el.querySelector('.options-hint')).toBeNull();
  });

  it('should render optionsExtraComponent inline right after the target param when optionsExtraAfterParamId is set', () => {
    uiRegistry.register({
      toolId: 'dual-sample',
      optionsExtraComponent: TestOptionsExtraComponent,
      optionsExtraAfterParamId: 'mode',
    });

    execution.loadTool(dualTool);
    fixture.detectChanges();

    const grid = (fixture.nativeElement as HTMLElement).querySelector('.studio-options-grid');
    expect(grid).toBeTruthy();
    const children = Array.from(grid!.children);
    const modeIdx = children.findIndex((c) => c.querySelector('select[aria-label="Mode"]'));
    const extraIdx = children.findIndex(
      (c) =>
        c.classList.contains('options-extra-marker') || c.querySelector('.options-extra-marker'),
    );
    expect(modeIdx).toBeGreaterThanOrEqual(0);
    expect(extraIdx).toBe(modeIdx + 1);
  });

  it('should support resolveOutputComponent contribution slot with dynamic inputs and fallback', () => {
    uiRegistry.register({
      toolId: 'dual-sample',
      resolveOutputComponent: (vals, res) =>
        vals['mode'] === 'tree'
          ? {
              component: TestCustomOutputComponent,
              inputs: { payload: String((res.data as { parsed: string })?.parsed ?? '') },
            }
          : null,
    });

    execution.loadTool(dualTool);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    // Default mode is 'format', so resolveOutputComponent returns null -> default output editor
    expect(el.querySelector('.custom-output-marker')).toBeNull();
    expect(el.querySelectorAll('microtools-monaco-editor').length).toBe(2);

    // Switch mode to 'tree' -> custom output component renders with bound inputs
    const modeSelect = el.querySelector('select[aria-label="Mode"]') as HTMLSelectElement;
    modeSelect.value = 'tree';
    modeSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const customOutput = el.querySelector('.custom-output-marker');
    expect(customOutput).toBeTruthy();
    expect(customOutput?.textContent).toContain('Custom Output: {"a":1}');
    expect(el.querySelectorAll('microtools-monaco-editor').length).toBe(1);
  });

  it('should pass optionsSummary and outputStatus to microtools-shell', () => {
    const layoutService = TestBed.inject(LayoutService);
    layoutService.setIsMobile(true);
    layoutService.setMobileMode('single');
    layoutService.setActiveTab('input');

    execution.loadTool(dualTool);
    fixture.detectChanges();

    const shell = fixture.debugElement.query(By.directive(Shell)).componentInstance as Shell;
    expect(shell.optionsSummary()).toContain('Format');
    expect(shell.optionsSummary()).toContain('2 Spaces');
    expect(shell.outputStatus()).toBe('idle');

    // Editing input updates outputStatus to 'updated'
    execution.setValue('source', '{"b":2}');
    fixture.detectChanges();
    expect(shell.outputStatus()).toBe('updated');

    // Viewing output tab clears outputStatus back to 'idle'
    layoutService.setActiveTab('output');
    fixture.detectChanges();
    expect(shell.outputStatus()).toBe('idle');

    // Switching back to input and producing an error sets outputStatus to 'error'
    layoutService.setActiveTab('input');
    execution.setValue('source', 'INVALID');
    fixture.detectChanges();
    expect(shell.outputStatus()).toBe('error');
  });

  it('should save and restore Monaco editorViewState via TabStateRegistryService on Workspace Tab switches', async () => {
    const registry = TestBed.inject(ToolRegistryService);
    const session = TestBed.inject(WorkspaceSessionService);
    const tabState = TestBed.inject(TabStateRegistryService);

    registry.registerTool(dualTool);
    registry.registerTool(minimalTool);

    session.selectTool('dual-sample');
    const tab1 = session.activeTabId()!;
    fixture.detectChanges();
    await fixture.whenStable();
    await Promise.resolve();

    const savedViewState = { cursorState: [{ position: { lineNumber: 5, column: 3 } }] };
    const inputFakeEditor = fakeMonaco.monaco.editors[0];
    expect(inputFakeEditor).toBeDefined();
    inputFakeEditor.setSimulatedViewState(savedViewState);

    session.selectTool('minimal-tool');
    const tab2 = session.activeTabId()!;
    fixture.detectChanges();
    await fixture.whenStable();
    await Promise.resolve();

    expect(tabState.getTabState(tab1)?.editorViewState).toEqual(savedViewState);

    session.activateTab(tab1);
    fixture.detectChanges();
    await fixture.whenStable();
    await Promise.resolve();

    expect(inputFakeEditor.restoredViewStates).toContainEqual(savedViewState);
    expect(session.activeTabId()).toBe(tab1);
    expect(tab2).not.toBe(tab1);
  });

  it('should pass distinct ariaLabel inputs to Input and Output Monaco editors', () => {
    execution.loadTool(dualTool);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const editorDes = fixture.debugElement.queryAll(By.directive(MonacoEditor));
    expect(editorDes.length).toBe(2);

    const inputEditor = editorDes[0].componentInstance as MonacoEditor;
    const outputEditor = editorDes[1].componentInstance as MonacoEditor;
    expect(inputEditor.ariaLabel()).toBe('Input editor');
    expect(outputEditor.ariaLabel()).toBe('Output editor');

    expect(el.querySelector('[aria-label="Input editor"]')).toBeTruthy();
    expect(el.querySelector('[aria-label="Output editor"]')).toBeTruthy();
  });
});
