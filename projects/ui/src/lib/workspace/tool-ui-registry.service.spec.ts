import { ApplicationInitStatus, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { MicrotoolExecutionResult } from '@microtools/plugin-sdk';
import {
  TOOL_UI_CONTRIBUTIONS,
  ToolUiContribution,
  ToolUiRegistryService,
  provideToolUi,
} from './tool-ui-registry.service';

@Component({
  selector: 'microtools-test-workspace',
  template: '<p>Custom Workspace</p>',
})
class DummyWorkspaceComponent {}

@Component({
  selector: 'microtools-test-options-extra',
  template: '<p>Options Extra</p>',
})
class DummyOptionsExtraComponent {}

@Component({
  selector: 'microtools-test-output',
  template: '<p>Custom Output</p>',
})
class DummyOutputComponent {}

describe('ToolUiRegistryService', () => {
  let service: ToolUiRegistryService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ToolUiRegistryService);
  });

  it('should register and retrieve a contribution by toolId', () => {
    const contribution: ToolUiContribution = {
      toolId: 'json-tool',
      workspaceComponent: DummyWorkspaceComponent,
    };

    service.register(contribution);

    expect(service.get('json-tool')).toEqual(contribution);
    expect(service.get('missing-tool')).toBeUndefined();
  });

  it('should register multiple contributions via registerMany and overwrite duplicates by toolId', () => {
    const first: ToolUiContribution = {
      toolId: 'tool-a',
      workspaceComponent: DummyWorkspaceComponent,
    };
    const second: ToolUiContribution = {
      toolId: 'tool-b',
      optionsExtraComponent: DummyOptionsExtraComponent,
    };
    const updatedA: ToolUiContribution = {
      toolId: 'tool-a',
      resolveOutputComponent: (
        _values: Record<string, unknown>,
        result: MicrotoolExecutionResult,
      ) =>
        result.isValid ? { component: DummyOutputComponent, inputs: { data: result.data } } : null,
    };

    service.registerMany([first, second]);
    expect(service.get('tool-a')).toEqual(first);
    expect(service.get('tool-b')).toEqual(second);

    service.register(updatedA);
    expect(service.get('tool-a')).toEqual(updatedA);
  });

  it('provideToolUi should bind TOOL_UI_CONTRIBUTIONS and auto-register into ToolUiRegistryService', async () => {
    TestBed.resetTestingModule();

    const contribA: ToolUiContribution = {
      toolId: 'diff-studio',
      optionsExtraComponent: DummyOptionsExtraComponent,
    };
    const contribB: ToolUiContribution = {
      toolId: 'text-data-studio',
      resolveOutputComponent: (values) =>
        values['operation'] === 'tree' ? { component: DummyOutputComponent } : null,
    };

    TestBed.configureTestingModule({
      providers: [provideToolUi(contribA), provideToolUi(contribB)],
    });

    await TestBed.inject(ApplicationInitStatus).donePromise;

    const registry = TestBed.inject(ToolUiRegistryService);
    const tokens = TestBed.inject(TOOL_UI_CONTRIBUTIONS);

    expect(tokens.length).toBe(2);
    expect(registry.get('diff-studio')).toEqual(contribA);
    expect(registry.get('text-data-studio')).toEqual(contribB);
  });
});
