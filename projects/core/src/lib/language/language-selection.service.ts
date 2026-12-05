import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import {
  LanguagePickerOption,
  MicrotoolDefinition,
  resolveInputRole,
} from '@microtools/plugin-sdk';
import { ToolExecutionService, ToolInputMutation } from '../execution/tool-execution.service';
import { LanguageDetectionService } from './language-detection.service';

export type LanguagePickerTarget = 'input' | 'output';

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

@Injectable({
  providedIn: 'root',
})
export class LanguageSelectionService {
  private readonly destroyRef = inject(DestroyRef);
  private readonly toolExecution = inject(ToolExecutionService);
  private readonly languageDetection = inject(LanguageDetectionService);

  private readonly _isOpen = signal<boolean>(false);
  private readonly _target = signal<LanguagePickerTarget>('input');
  private readonly _selectedLanguage = signal<'auto' | string>('auto');
  private readonly _detectedLanguage = signal<string>('plaintext');

  private readonly languageListeners = new Set<(lang: string) => void>();
  private detectTimer: ReturnType<typeof setTimeout> | null = null;

  readonly isOpen = this._isOpen.asReadonly();
  readonly target = this._target.asReadonly();
  readonly selectedLanguage = this._selectedLanguage.asReadonly();
  readonly detectedLanguage = this._detectedLanguage.asReadonly();

  readonly statusBarLanguageState = computed<StatusBarLanguageState>(() => {
    const tool = this.toolExecution.activeTool();
    if (!tool) return { mode: 'none' };

    const config = tool.languageConfig ?? { mode: 'single' };
    if (config.mode === 'none') {
      return { mode: 'none' };
    }

    if (config.mode === 'dual') {
      const vals = this.toolExecution.values();
      const inputParam = tool.inputs.find((p) => p.id === config.inputParamId);
      const outputParam = tool.inputs.find((p) => p.id === config.outputParamId);
      const inputSelected = String(vals[config.inputParamId] ?? inputParam?.defaultValue ?? 'auto');
      const outputSelected = String(
        vals[config.outputParamId] ?? outputParam?.defaultValue ?? 'same',
      );
      const resultLangs = this.toolExecution.result().languages;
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
    const tool = this.toolExecution.activeTool();
    if (!tool) return 'plaintext';

    const config = tool.languageConfig ?? { mode: 'single' };
    if (config.mode === 'none') return 'plaintext';

    if (config.mode === 'single') {
      const selected = this._selectedLanguage();
      return selected === 'auto' ? this._detectedLanguage() : selected;
    }

    const dynamicLang = this.toolExecution.result().languages?.input;
    if (dynamicLang) return dynamicLang;

    const primaryInput = tool.inputs.find(
      (param) => resolveInputRole(param, tool.inputs, tool.workspaceType) === 'primary',
    );
    return primaryInput?.language ?? 'plaintext';
  });

  readonly outputLanguage = computed<string>(() => {
    const tool = this.toolExecution.activeTool();
    if (!tool) return 'plaintext';

    const config = tool.languageConfig ?? { mode: 'single' };
    if (config.mode === 'none') return 'plaintext';

    const dynamicLang = this.toolExecution.result().languages?.output;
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
    const unsubscribe = this.toolExecution.onInputMutation((mutation) => {
      this.handleInputMutation(mutation);
    });
    this.destroyRef.onDestroy(() => {
      unsubscribe();
      this.cancelPendingDetection();
    });
  }

  open(target: LanguagePickerTarget = 'input'): void {
    this._target.set(target);
    this._isOpen.set(true);
  }

  close(): void {
    this._isOpen.set(false);
  }

  selectLanguage(langId: string, target: LanguagePickerTarget = this._target()): void {
    const state = this.statusBarLanguageState();
    if (state.mode === 'dual') {
      const paramId = target === 'output' ? state.outputParamId : state.inputParamId;
      this.toolExecution.setValue(paramId, langId);
    } else if (state.mode === 'single') {
      this.setSelectedLanguage(langId);
    }
  }

  setSelectedLanguage(lang: 'auto' | string): void {
    if (!this.toolExecution.activeTool()) return;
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

  restoreSelectedLanguage(lang: 'auto' | string = 'auto'): void {
    const tool = this.toolExecution.activeTool();
    if (!tool) {
      this.cancelPendingDetection();
      this._selectedLanguage.set('auto');
      this._detectedLanguage.set('plaintext');
      return;
    }

    this._selectedLanguage.set(lang);
    this._detectedLanguage.set('plaintext');

    const config = tool.languageConfig ?? { mode: 'single' };
    if (config.mode === 'single' && lang === 'auto') {
      this.detectNow();
    } else {
      this.cancelPendingDetection();
    }
  }

  onLanguageChange(listener: (lang: string) => void): () => void {
    this.languageListeners.add(listener);
    return () => {
      this.languageListeners.delete(listener);
    };
  }

  private handleInputMutation(mutation: ToolInputMutation): void {
    const tool = mutation.tool;
    if (!tool) {
      this.cancelPendingDetection();
      this._selectedLanguage.set('auto');
      this._detectedLanguage.set('plaintext');
      return;
    }

    if (mutation.reason === 'load') {
      this.cancelPendingDetection();
      this._selectedLanguage.set('auto');
      this._detectedLanguage.set('plaintext');
      const config = tool.languageConfig ?? { mode: 'single' };
      if (config.mode === 'single') {
        this.detectNow();
      }
      return;
    }

    if (mutation.reason === 'edit' && mutation.updates) {
      this.scheduleDetectionForUpdates(tool, mutation.updates);
      return;
    }

    if (mutation.reason === 'clear' || mutation.reason === 'swap') {
      if (
        (tool.languageConfig?.mode ?? 'single') === 'single' &&
        this._selectedLanguage() === 'auto'
      ) {
        this.detectNow();
      }
    }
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
    const tool = this.toolExecution.activeTool();
    if (!tool) {
      this._detectedLanguage.set('plaintext');
      return;
    }

    const vals = this.toolExecution.values();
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
}
