import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import {
  LanguagePickerOption,
  MicrotoolDefinition,
  MicrotoolExecutionResult,
  getDefaultToolValues,
  resolveInputRole,
} from '@microtools/plugin-sdk';
import { LanguageDetectionService } from '../language/language-detection.service';

export type StatusBarLanguageState =
  | { mode: 'none' }
  | { mode: 'single'; selected: 'auto' | string; resolved: string; isAutoDetected: boolean }
  | {
      mode: 'dual';
      inputParamId: string;
      outputParamId: string;
      inputSelected: string;
      inputResolved: string;
      isInputAutoDetected: boolean;
      outputSelected: string;
      outputResolved: string;
      inputOptions: LanguagePickerOption[];
      outputOptions: LanguagePickerOption[];
    };

const DETECT_DEBOUNCE_MS = 250;
const LARGE_EDIT_DELTA_CHARS = 20;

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
  private readonly languageDetection = inject(LanguageDetectionService);

  private readonly _activeTool = signal<MicrotoolDefinition | null>(null);
  private readonly _values = signal<Record<string, unknown>>({});
  private readonly _result = signal<MicrotoolExecutionResult>(EMPTY_RESULT);
  private readonly _isExecuting = signal<boolean>(false);
  private readonly _lastDurationMs = signal<number>(0);
  private readonly _lastCompletedRun = signal<ToolExecutionRun | null>(null);
  private readonly _selectedLanguage = signal<'auto' | string>('auto');
  private readonly _detectedLanguage = signal<string>('plaintext');

  private readonly listeners = new Set<(run: ToolExecutionRun) => void>();
  private readonly languageListeners = new Set<(lang: string) => void>();
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private detectTimer: ReturnType<typeof setTimeout> | null = null;
  private activeAbortController: AbortController | null = null;
  private currentRunId = 0;

  readonly activeTool = this._activeTool.asReadonly();
  readonly values = this._values.asReadonly();
  readonly result = this._result.asReadonly();
  readonly isExecuting = this._isExecuting.asReadonly();
  readonly lastDurationMs = this._lastDurationMs.asReadonly();
  readonly lastCompletedRun = this._lastCompletedRun.asReadonly();
  readonly selectedLanguage = this._selectedLanguage.asReadonly();
  readonly detectedLanguage = this._detectedLanguage.asReadonly();

  readonly statusBarLanguageState = computed<StatusBarLanguageState>(() => {
    const tool = this._activeTool();
    if (!tool) return { mode: 'none' };

    const config = tool.languageConfig ?? { mode: 'single' };
    if (config.mode === 'none') {
      return { mode: 'none' };
    }

    if (config.mode === 'dual') {
      const vals = this._values();
      const inputParam = tool.inputs.find((p) => p.id === config.inputParamId);
      const outputParam = tool.inputs.find((p) => p.id === config.outputParamId);
      const inputSelected = String(vals[config.inputParamId] ?? inputParam?.defaultValue ?? 'auto');
      const outputSelected = String(
        vals[config.outputParamId] ?? outputParam?.defaultValue ?? 'same',
      );
      const resultLangs = this._result().languages;
      const inputResolved =
        resultLangs?.input ?? (inputSelected === 'auto' ? 'json' : inputSelected);
      const isInputAutoDetected = inputSelected === 'auto';
      const outputResolved =
        outputSelected === 'tree'
          ? 'tree'
          : outputSelected === 'same'
            ? inputResolved
            : (resultLangs?.output ?? outputSelected);

      return {
        mode: 'dual',
        inputParamId: config.inputParamId,
        outputParamId: config.outputParamId,
        inputSelected,
        inputResolved,
        isInputAutoDetected,
        outputSelected,
        outputResolved,
        inputOptions: (inputParam?.options ?? []).map((o) => ({
          id: String(o.value),
          label: o.label,
        })),
        outputOptions: (outputParam?.options ?? []).map((o) => ({
          id: String(o.value),
          label: o.label,
        })),
      };
    }

    const selected = this._selectedLanguage();
    const resolved = selected === 'auto' ? this._detectedLanguage() : selected;
    return {
      mode: 'single',
      selected,
      resolved,
      isAutoDetected: selected === 'auto',
    };
  });

  readonly inputLanguage = computed<string>(() => {
    const tool = this._activeTool();
    if (!tool) return 'plaintext';

    const config = tool.languageConfig ?? { mode: 'single' };
    if (config.mode === 'none') return 'plaintext';

    if (config.mode === 'single') {
      const selected = this._selectedLanguage();
      return selected === 'auto' ? this._detectedLanguage() : selected;
    }

    const dynamicLang = this._result().languages?.input;
    if (dynamicLang) return dynamicLang;

    const primaryInput = tool.inputs.find(
      (param) => resolveInputRole(param, tool.inputs, tool.workspaceType) === 'primary',
    );
    return primaryInput?.language ?? 'plaintext';
  });

  readonly outputLanguage = computed<string>(() => {
    const tool = this._activeTool();
    if (!tool) return 'plaintext';

    const config = tool.languageConfig ?? { mode: 'single' };
    if (config.mode === 'none') return 'plaintext';

    const dynamicLang = this._result().languages?.output;
    if (config.mode === 'single') {
      if (dynamicLang && dynamicLang !== 'plaintext') {
        return dynamicLang;
      }
      return this.inputLanguage();
    }

    if (dynamicLang) return dynamicLang;
    return tool.outputs[0]?.language ?? 'plaintext';
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.cancelPendingExecution();
      this.cancelPendingDetection();
    });
  }

  /**
   * Loads a microtool into the execution engine, optionally seeding initial input values
   * and selected language, or resets all execution state when `tool` is `null`.
   */
  loadTool(
    tool: MicrotoolDefinition | null,
    initialValues?: Record<string, unknown>,
    initialSelectedLanguage?: 'auto' | string,
  ): void {
    this.cancelPendingExecution();
    this.cancelPendingDetection();

    if (!tool) {
      this._activeTool.set(null);
      this._values.set({});
      this._result.set(EMPTY_RESULT);
      this._isExecuting.set(false);
      this._lastDurationMs.set(0);
      this._lastCompletedRun.set(null);
      this._selectedLanguage.set('auto');
      this._detectedLanguage.set('plaintext');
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

    const nextLang = initialSelectedLanguage ?? 'auto';
    this._activeTool.set(tool);
    this._values.set(seeded);
    this._result.set(EMPTY_RESULT);
    this._isExecuting.set(false);
    this._lastDurationMs.set(0);
    this._selectedLanguage.set(nextLang);
    this._detectedLanguage.set('plaintext');

    const config = tool.languageConfig ?? { mode: 'single' };
    if (config.mode === 'single' && nextLang === 'auto') {
      this.detectNow();
    }

    this.scheduleExecution();
  }

  setSelectedLanguage(lang: 'auto' | string): void {
    if (!this._activeTool()) return;
    this._selectedLanguage.set(lang);

    if (lang === 'auto') {
      this.detectNow();
    } else {
      this.cancelPendingDetection();
    }

    for (const listener of [...this.languageListeners]) {
      listener(lang);
    }
  }

  onLanguageChange(listener: (lang: string) => void): () => void {
    this.languageListeners.add(listener);
    return () => {
      this.languageListeners.delete(listener);
    };
  }

  setValue(paramId: string, value: unknown): void {
    const tool = this._activeTool();
    if (!tool) return;
    const prev = this._values()[paramId];
    this._values.update((current) => ({ ...current, [paramId]: value }));
    this.scheduleDetectionForUpdates(tool, [{ paramId, prev, next: value }]);
    this.scheduleExecution();
  }

  patchValues(partial: Record<string, unknown>): void {
    const tool = this._activeTool();
    if (!tool) return;
    const currentValues = this._values();
    const updates = Object.entries(partial).map(([paramId, next]) => ({
      paramId,
      prev: currentValues[paramId],
      next,
    }));
    this._values.update((current) => ({ ...current, ...partial }));
    this.scheduleDetectionForUpdates(tool, updates);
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
    if (
      (tool.languageConfig?.mode ?? 'single') === 'single' &&
      this._selectedLanguage() === 'auto'
    ) {
      this.detectNow();
    }
    this.scheduleExecution();
  }

  swapPrimarySecondaryInputs(): void {
    const tool = this._activeTool();
    if (!tool) return;

    const primary = tool.inputs.find(
      (p) => resolveInputRole(p, tool.inputs, tool.workspaceType) === 'primary',
    );
    const secondary = tool.inputs.find(
      (p) => resolveInputRole(p, tool.inputs, tool.workspaceType) === 'secondary',
    );
    if (!primary || !secondary) return;

    this._values.update((current) => ({
      ...current,
      [primary.id]: current[secondary.id],
      [secondary.id]: current[primary.id],
    }));
    if (
      (tool.languageConfig?.mode ?? 'single') === 'single' &&
      this._selectedLanguage() === 'auto'
    ) {
      this.detectNow();
    }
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

  private cancelPendingDetection(): void {
    if (this.detectTimer !== null) {
      clearTimeout(this.detectTimer);
      this.detectTimer = null;
    }
  }

  private scheduleDetectionForUpdates(
    tool: MicrotoolDefinition,
    updates: ReadonlyArray<{ paramId: string; prev: unknown; next: unknown }>,
  ): void {
    const config = tool.languageConfig ?? { mode: 'single' };
    if (config.mode !== 'single' || this._selectedLanguage() !== 'auto') {
      return;
    }

    const relevantUpdates = updates.filter(({ paramId }) => {
      const param = tool.inputs.find((p) => p.id === paramId);
      if (!param) return false;
      const role = resolveInputRole(param, tool.inputs, tool.workspaceType);
      return role === 'primary' || role === 'secondary';
    });

    if (relevantUpdates.length === 0) return;

    const shouldRunImmediate = relevantUpdates.some(({ prev, next }) => {
      const prevStr = typeof prev === 'string' ? prev : '';
      const nextStr = typeof next === 'string' ? next : '';
      if (!nextStr.trim()) return true;
      return Math.abs(nextStr.length - prevStr.length) >= LARGE_EDIT_DELTA_CHARS;
    });

    this.cancelPendingDetection();

    if (shouldRunImmediate) {
      this.detectNow();
    } else {
      this.detectTimer = setTimeout(() => {
        this.detectTimer = null;
        this.detectNow();
      }, DETECT_DEBOUNCE_MS);
    }
  }

  private detectNow(): void {
    const tool = this._activeTool();
    if (!tool) {
      this._detectedLanguage.set('plaintext');
      return;
    }

    const vals = this._values();
    const primary = tool.inputs.find(
      (p) => resolveInputRole(p, tool.inputs, tool.workspaceType) === 'primary',
    );
    const secondary = tool.inputs.find(
      (p) => resolveInputRole(p, tool.inputs, tool.workspaceType) === 'secondary',
    );

    const primaryText =
      primary && typeof vals[primary.id] === 'string' ? (vals[primary.id] as string) : '';
    const primaryDetected = this.languageDetection.detect(primaryText);
    if (primaryDetected !== 'plaintext') {
      this._detectedLanguage.set(primaryDetected);
      return;
    }

    if (secondary) {
      const secondaryText =
        typeof vals[secondary.id] === 'string' ? (vals[secondary.id] as string) : '';
      this._detectedLanguage.set(this.languageDetection.detect(secondaryText));
      return;
    }

    this._detectedLanguage.set('plaintext');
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
          },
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
    startTime: number,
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
    durationMs: number,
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
