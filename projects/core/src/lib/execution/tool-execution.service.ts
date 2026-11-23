import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import {
  MicrotoolDefinition,
  MicrotoolExecutionResult,
  getDefaultToolValues,
  resolveInputRole,
} from '@microtools/plugin-sdk';

export interface ToolExecutionRun {
  toolId: string;
  toolName: string;
  values: Record<string, unknown>;
  result: MicrotoolExecutionResult;
  durationMs: number;
  timestamp: number;
}

const EMPTY_RESULT: MicrotoolExecutionResult = { output: '', isValid: true };

function isPromiseLike<T>(value: unknown): value is PromiseLike<T> {
  return (
    value !== null &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof (value as PromiseLike<T>).then === 'function'
  );
}

@Injectable({
  providedIn: 'root',
})
export class ToolExecutionService {
  private readonly destroyRef = inject(DestroyRef);

  private readonly _activeTool = signal<MicrotoolDefinition | null>(null);
  private readonly _values = signal<Record<string, unknown>>({});
  private readonly _result = signal<MicrotoolExecutionResult>(EMPTY_RESULT);
  private readonly _isExecuting = signal<boolean>(false);
  private readonly _lastDurationMs = signal<number>(0);
  private readonly _lastCompletedRun = signal<ToolExecutionRun | null>(null);

  private readonly listeners = new Set<(run: ToolExecutionRun) => void>();
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private activeAbortController: AbortController | null = null;
  private currentRunId = 0;

  readonly activeTool = this._activeTool.asReadonly();
  readonly values = this._values.asReadonly();
  readonly result = this._result.asReadonly();
  readonly isExecuting = this._isExecuting.asReadonly();
  readonly lastDurationMs = this._lastDurationMs.asReadonly();
  readonly lastCompletedRun = this._lastCompletedRun.asReadonly();

  readonly inputLanguage = computed<string>(() => {
    const dynamicLang = this._result().languages?.input;
    if (dynamicLang) return dynamicLang;

    const tool = this._activeTool();
    if (!tool) return 'plaintext';

    const primaryInput = tool.inputs.find(
      (param) => resolveInputRole(param, tool.inputs, tool.workspaceType) === 'primary'
    );
    return primaryInput?.language ?? 'plaintext';
  });

  readonly outputLanguage = computed<string>(() => {
    const dynamicLang = this._result().languages?.output;
    if (dynamicLang) return dynamicLang;

    const tool = this._activeTool();
    if (!tool) return 'plaintext';

    return tool.outputs[0]?.language ?? 'plaintext';
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.cancelPendingExecution();
    });
  }

  /**
   * Loads a microtool into the execution engine, optionally seeding initial input values,
   * or resets all execution state when `tool` is `null`.
   */
  loadTool(tool: MicrotoolDefinition | null, initialValues?: Record<string, unknown>): void {
    this.cancelPendingExecution();

    if (!tool) {
      this._activeTool.set(null);
      this._values.set({});
      this._result.set(EMPTY_RESULT);
      this._isExecuting.set(false);
      this._lastDurationMs.set(0);
      this._lastCompletedRun.set(null);
      return;
    }

    const seeded = getDefaultToolValues(tool);
    if (initialValues) {
      for (const [key, val] of Object.entries(initialValues)) {
        if (val !== undefined) {
          seeded[key] = val;
        }
      }
    }

    this._activeTool.set(tool);
    this._values.set(seeded);
    this._result.set(EMPTY_RESULT);
    this._isExecuting.set(false);
    this._lastDurationMs.set(0);

    this.scheduleExecution();
  }

  setValue(paramId: string, value: unknown): void {
    if (!this._activeTool()) return;
    this._values.update((current) => ({ ...current, [paramId]: value }));
    this.scheduleExecution();
  }

  patchValues(partial: Record<string, unknown>): void {
    if (!this._activeTool()) return;
    this._values.update((current) => ({ ...current, ...partial }));
    this.scheduleExecution();
  }

  clearPrimaryInputs(): void {
    const tool = this._activeTool();
    if (!tool) return;

    this._values.update((current) => {
      const next = { ...current };
      for (const param of tool.inputs) {
        const role = resolveInputRole(param, tool.inputs, tool.workspaceType);
        if (role === 'primary' || role === 'secondary') {
          next[param.id] = '';
        }
      }
      return next;
    });
    this.scheduleExecution();
  }

  swapPrimarySecondaryInputs(): void {
    const tool = this._activeTool();
    if (!tool) return;

    const primary = tool.inputs.find(
      (p) => resolveInputRole(p, tool.inputs, tool.workspaceType) === 'primary'
    );
    const secondary = tool.inputs.find(
      (p) => resolveInputRole(p, tool.inputs, tool.workspaceType) === 'secondary'
    );
    if (!primary || !secondary) return;

    this._values.update((current) => ({
      ...current,
      [primary.id]: current[secondary.id],
      [secondary.id]: current[primary.id],
    }));
    this.scheduleExecution();
  }

  hasPrimaryInputContent(): boolean {
    const tool = this._activeTool();
    if (!tool) return false;

    const values = this._values();
    return tool.inputs.some((param) => {
      const role = resolveInputRole(param, tool.inputs, tool.workspaceType);
      if (role !== 'primary' && role !== 'secondary') return false;
      const val = values[param.id];
      return typeof val === 'string' && val.length > 0;
    });
  }

  getSnapshot(): Record<string, unknown> {
    return { ...this._values() };
  }

  onRunComplete(listener: (run: ToolExecutionRun) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private cancelPendingExecution(): void {
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.activeAbortController) {
      this.activeAbortController.abort();
      this.activeAbortController = null;
    }
    this.currentRunId++;
    this._isExecuting.set(false);
  }

  private scheduleExecution(): void {
    const tool = this._activeTool();
    if (!tool) return;

    this.cancelPendingExecution();

    const debounceMs = tool.debounceMs ?? 0;
    if (debounceMs > 0) {
      this.debounceTimer = setTimeout(() => {
        this.debounceTimer = null;
        this.executeNow();
      }, debounceMs);
    } else {
      this.executeNow();
    }
  }

  private executeNow(): void {
    const tool = this._activeTool();
    if (!tool) return;

    const runId = ++this.currentRunId;
    const controller = new AbortController();
    this.activeAbortController = controller;

    const snapshot = this.getSnapshot();
    const startTime = performance.now();

    try {
      const outputOrPromise = tool.execute(snapshot, { signal: controller.signal });

      if (isPromiseLike<MicrotoolExecutionResult>(outputOrPromise)) {
        this._isExecuting.set(true);
        Promise.resolve(outputOrPromise).then(
          (execResult) => {
            if (runId !== this.currentRunId || controller.signal.aborted) return;
            const durationMs = performance.now() - startTime;
            this.finishRun(tool, snapshot, execResult, durationMs);
          },
          (err: unknown) => {
            if (runId !== this.currentRunId || controller.signal.aborted) return;
            this.recordExecutionError(tool, snapshot, err, startTime);
          }
        );
      } else {
        const durationMs = performance.now() - startTime;
        this.finishRun(tool, snapshot, outputOrPromise, durationMs);
      }
    } catch (err: unknown) {
      this.recordExecutionError(tool, snapshot, err, startTime);
    }
  }

  private recordExecutionError(
    tool: MicrotoolDefinition,
    snapshot: Record<string, unknown>,
    err: unknown,
    startTime: number
  ): void {
    const durationMs = performance.now() - startTime;
    const errorResult: MicrotoolExecutionResult = {
      output: '',
      isValid: false,
      error: err instanceof Error ? err.message : String(err),
    };
    this.finishRun(tool, snapshot, errorResult, durationMs);
  }

  private finishRun(
    tool: MicrotoolDefinition,
    values: Record<string, unknown>,
    execResult: MicrotoolExecutionResult,
    durationMs: number
  ): void {
    this._result.set(execResult);
    this._lastDurationMs.set(durationMs);
    this._isExecuting.set(false);

    const run: ToolExecutionRun = {
      toolId: tool.id,
      toolName: tool.name,
      values: { ...values },
      result: execResult,
      durationMs,
      timestamp: Date.now(),
    };
    this._lastCompletedRun.set(run);

    for (const listener of [...this.listeners]) {
      listener(run);
    }
  }
}
