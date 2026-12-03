import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import { ToolExecutionService, ToolExecutionRun } from '../execution/tool-execution.service';
import { AuxiliaryPanelService, parseErrorToDiagnostic } from './auxiliary-panel.service';

describe('AuxiliaryPanelService', () => {
  let service: AuxiliaryPanelService;
  let execution: ToolExecutionService;

  const sampleTool: MicrotoolDefinition = {
    id: 'sample-tool',
    name: 'Sample Studio',
    category: 'text',
    description: 'Sample',
    icon: 'zap',
    tags: [],
    workspaceType: 'diff-editor',
    inputs: [
      {
        id: 'primaryIn',
        label: 'Primary',
        type: 'code',
        role: 'primary',
        defaultValue: 'abc\ndef',
      },
      {
        id: 'secondaryIn',
        label: 'Secondary',
        type: 'code',
        role: 'secondary',
        defaultValue: '12',
      },
      { id: 'flag', label: 'Flag', type: 'boolean', role: 'option', defaultValue: true },
    ],
    outputs: [{ id: 'out', label: 'Output', type: 'code' }],
    execute: (inputs: Record<string, unknown>) => {
      if (inputs['primaryIn'] === 'STRUCTURED_DIAG') {
        return {
          output: '',
          isValid: false,
          diagnostics: [{ id: 'd1', severity: 'warning', message: 'Missing key', line: 2 }],
        };
      }
      if (inputs['primaryIn'] === 'ERROR_LINE_COL') {
        return {
          output: '',
          isValid: false,
          error: 'Unexpected token at line 4, column 9',
        };
      }
      return {
        output: 'result-text',
        isValid: true,
      };
    },
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ToolExecutionService, AuxiliaryPanelService],
    });
    execution = TestBed.inject(ToolExecutionService);
    service = TestBed.inject(AuxiliaryPanelService);
  });

  it('should parse error strings with line, column, or position into DiagnosticProblem', () => {
    const diag1 = parseErrorToDiagnostic('Unexpected token at line 5, column 12', 'JSON');
    expect(diag1).toEqual({
      id: 'diag-problem',
      severity: 'error',
      message: 'Unexpected token at line 5, column 12',
      source: 'JSON',
      line: 5,
      column: 12,
    });

    const diag2 = parseErrorToDiagnostic('Syntax error at 3:14', 'YAML');
    expect(diag2.line).toBe(3);
    expect(diag2.column).toBe(14);

    const diag3 = parseErrorToDiagnostic('Parse error at position 42', 'Parser');
    expect(diag3.line).toBeUndefined();
    expect(diag3.column).toBe(42);
  });

  it('should default activeTab to problems and allow switching tabs', () => {
    expect(service.activeTab()).toBe('problems');
    service.setActiveTab('metrics');
    expect(service.activeTab()).toBe('metrics');
    service.setActiveTab('output');
    expect(service.activeTab()).toBe('output');
  });

  it('should expose structured diagnostics when present or parse error fallback', () => {
    execution.loadTool(sampleTool);
    expect(service.diagnosticProblems()).toEqual([]);

    execution.setValue('primaryIn', 'STRUCTURED_DIAG');
    expect(service.diagnosticProblems()).toEqual([
      { id: 'd1', severity: 'warning', message: 'Missing key', line: 2, source: 'Sample Studio' },
    ]);

    execution.setValue('primaryIn', 'ERROR_LINE_COL');
    const fallback = service.diagnosticProblems();
    expect(fallback.length).toBe(1);
    expect(fallback[0].severity).toBe('error');
    expect(fallback[0].line).toBe(4);
    expect(fallback[0].column).toBe(9);
    expect(fallback[0].source).toBe('Sample Studio');
  });

  it('should compute executionMetrics aggregating primary and secondary inputs and return null when no tool loaded', () => {
    expect(service.executionMetrics()).toBeNull();

    execution.loadTool(sampleTool);
    const metrics = service.executionMetrics();
    expect(metrics).not.toBeNull();
    // 'abc\ndef' (7 chars, 2 lines) + '12' (2 chars, 1 line) = 9 chars, 3 lines, 9 bytes
    expect(metrics!.inputChars).toBe(9);
    expect(metrics!.inputBytes).toBe(9);
    expect(metrics!.inputLines).toBe(3);
    expect(metrics!.outputChars).toBe('result-text'.length);
    expect(metrics!.outputLines).toBe(1);
    expect(metrics!.durationMs).toBe(execution.lastDurationMs());
  });

  it('should log completed runs newest-first capped at 50 and skip empty valid runs', () => {
    execution.loadTool(sampleTool);
    expect(service.outputLogs().length).toBe(1);
    expect(service.outputLogs()[0].status).toBe('success');

    // Empty valid run should not add a log entry
    const emptyRun: ToolExecutionRun = {
      toolId: 'sample-tool',
      toolName: 'Sample Studio',
      values: {},
      result: { output: '', isValid: true },
      durationMs: 1,
      timestamp: Date.now(),
    };
    service.recordRun(emptyRun);
    expect(service.outputLogs().length).toBe(1);

    // Cap at 50
    for (let i = 0; i < 60; i++) {
      service.recordRun({
        toolId: 'sample-tool',
        toolName: 'Sample Studio',
        values: {},
        result: { output: `run-${i}`, isValid: true },
        durationMs: 1,
        timestamp: Date.now(),
      });
    }
    expect(service.outputLogs().length).toBe(50);
    expect(service.outputLogs()[0].details).toContain(`${'run-59'.length}`);

    service.clearLogs();
    expect(service.outputLogs().length).toBe(0);
  });

  it('should capture a completed run that occurred before AuxiliaryPanelService was instantiated', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [ToolExecutionService, AuxiliaryPanelService],
    });

    const freshExecution = TestBed.inject(ToolExecutionService);
    freshExecution.loadTool(sampleTool);

    const lateAuxiliary = TestBed.inject(AuxiliaryPanelService);
    expect(lateAuxiliary.outputLogs().length).toBe(1);
    expect(lateAuxiliary.outputLogs()[0].toolId).toBe('sample-tool');
    expect(lateAuxiliary.outputLogs()[0].status).toBe('success');
  });
});
