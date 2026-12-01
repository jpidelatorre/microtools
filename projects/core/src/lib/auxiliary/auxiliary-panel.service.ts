import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { DiagnosticProblem, resolveInputRole } from '@microtools/plugin-sdk';
import { ToolExecutionRun, ToolExecutionService } from '../execution/tool-execution.service';
import { AuxiliaryTab, ExecutionMetric, OutputLogEntry } from './auxiliary-models';

/**
 * Parses a raw execution error message into a structured `DiagnosticProblem`
 * by extracting optional line, column, or byte/char position metadata.
 */
export function parseErrorToDiagnostic(error: string, source: string): DiagnosticProblem {
  let line: number | undefined;
  let column: number | undefined;

  const lineMatch = error.match(/line\s+(\d+)/i) || error.match(/at\s+(\d+):(\d+)/i);
  const colMatch = error.match(/col(?:umn)?\s+(\d+)/i) || error.match(/position\s+(\d+)/i);

  if (lineMatch) {
    line = parseInt(lineMatch[1], 10);
    if (!colMatch && lineMatch[2]) {
      column = parseInt(lineMatch[2], 10);
    }
  }
  if (colMatch) {
    column = parseInt(colMatch[1], 10);
  }

  return {
    id: 'diag-problem',
    severity: 'error',
    message: error,
    source,
    line,
    column,
  };
}

const MAX_OUTPUT_LOGS = 50;

@Injectable({
  providedIn: 'root',
})
export class AuxiliaryPanelService {
  private readonly toolExecution = inject(ToolExecutionService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly textEncoder = new TextEncoder();

  readonly activeTab = signal<AuxiliaryTab>('problems');
  private readonly _outputLogs = signal<OutputLogEntry[]>([]);
  readonly outputLogs = this._outputLogs.asReadonly();

  readonly diagnosticProblems = computed<DiagnosticProblem[]>(() => {
    const result = this.toolExecution.result();
    const activeTool = this.toolExecution.activeTool();
    const sourceName = activeTool?.name ?? 'Workspace Parser';

    if (result.diagnostics && result.diagnostics.length > 0) {
      return result.diagnostics.map((diag) => ({
        ...diag,
        source: diag.source ?? sourceName,
      }));
    }

    if (!result.isValid && result.error) {
      return [parseErrorToDiagnostic(result.error, sourceName)];
    }

    return [];
  });

  readonly executionMetrics = computed<ExecutionMetric | null>(() => {
    const tool = this.toolExecution.activeTool();
    if (!tool) return null;

    const values = this.toolExecution.values();
    const result = this.toolExecution.result();

    let inputChars = 0;
    let inputLines = 0;
    let inputBytes = 0;

    for (const param of tool.inputs) {
      const role = resolveInputRole(param, tool.inputs, tool.workspaceType);
      if (role !== 'primary' && role !== 'secondary') continue;

      const raw = values[param.id];
      if (typeof raw !== 'string') continue;

      inputChars += raw.length;
      inputBytes += this.textEncoder.encode(raw).length;
      inputLines += raw ? raw.split('\n').length : 0;
    }

    const output = result.output ?? '';
    const outputChars = output.length;
    const outputBytes = this.textEncoder.encode(output).length;
    const outputLines = output ? output.split('\n').length : 0;
    const changePercent = inputBytes > 0 ? ((outputBytes - inputBytes) / inputBytes) * 100 : 0;

    return {
      durationMs: this.toolExecution.lastDurationMs(),
      inputChars,
      inputLines,
      inputBytes,
      outputChars,
      outputLines,
      outputBytes,
      changePercent,
      timestamp: this.toolExecution.lastCompletedRun()?.timestamp ?? Date.now(),
    };
  });

  constructor() {
    const unsubscribe = this.toolExecution.onRunComplete((run) => this.recordRun(run));
    this.destroyRef.onDestroy(unsubscribe);

    const latest = this.toolExecution.lastCompletedRun();
    if (latest) {
      this.recordRun(latest);
    }
  }

  setActiveTab(tab: AuxiliaryTab): void {
    this.activeTab.set(tab);
  }

  recordRun(run: ToolExecutionRun): void {
    if (run.result.output.length === 0 && run.result.isValid) {
      return;
    }

    const entry: OutputLogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: run.timestamp,
      toolId: run.toolId,
      operation: run.toolName,
      status: run.result.isValid ? 'success' : 'error',
      details: run.result.isValid
        ? `${run.result.output.length} characters generated`
        : run.result.error,
    };

    this._outputLogs.update((current) => [entry, ...current].slice(0, MAX_OUTPUT_LOGS));
  }

  logMessage(entry: {
    toolId: string;
    operation: string;
    status: OutputLogEntry['status'];
    details?: string;
  }): void {
    const logEntry: OutputLogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: Date.now(),
      toolId: entry.toolId,
      operation: entry.operation,
      status: entry.status,
      details: entry.details,
    };

    this._outputLogs.update((current) => [logEntry, ...current].slice(0, MAX_OUTPUT_LOGS));
  }

  clearLogs(): void {
    this._outputLogs.set([]);
  }
}
