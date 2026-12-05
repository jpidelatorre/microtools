import type { RetainedTextModel } from '@microtools/core';
import type * as MonacoType from 'monaco-editor';

export interface MonacoDisposable {
  dispose(): void;
}

export interface MonacoFontSpec {
  readonly family: string;
  readonly size: number;
  readonly letterSpacing: number;
}

export interface MonacoDiffViewState {
  readonly original: MonacoType.editor.ICodeEditorViewState | null;
  readonly modified: MonacoType.editor.ICodeEditorViewState | null;
}

export type ViewStateKey = 'editorViewState' | 'diffEditorViewState';

/** Narrow structural subset of the `monaco-editor` runtime used by the host module. */
export interface MonacoRuntime {
  readonly Uri?: {
    parse(value: string): MonacoType.Uri;
  };
  readonly editor: {
    create(
      container: HTMLElement,
      options: MonacoType.editor.IStandaloneEditorConstructionOptions,
    ): MonacoType.editor.IStandaloneCodeEditor;
    createDiffEditor(
      container: HTMLElement,
      options: MonacoType.editor.IStandaloneDiffEditorConstructionOptions,
    ): MonacoType.editor.IStandaloneDiffEditor;
    createModel?(
      value: string,
      language?: string,
      uri?: MonacoType.Uri,
    ): MonacoType.editor.ITextModel;
    setModelLanguage(model: MonacoType.editor.ITextModel, languageId: string): void;
    setTheme(themeName: string): void;
    remeasureFonts(): void;
  };
}

/** Port 1: Lazy Monaco runtime loader (ADR-0007). */
export interface MonacoLoaderPort {
  load(): Promise<MonacoRuntime>;
}

/** Port 2: Workspace Tab model & view-state persistence (ADR-0008). */
export interface TabStatePort {
  getTextModel<T extends RetainedTextModel>(tabId: string, slot: string): T | undefined;
  setTextModel(tabId: string, slot: string, model: RetainedTextModel): void;
  getViewState(tabId: string, key: ViewStateKey): unknown;
  saveViewState(tabId: string, key: ViewStateKey, state: unknown): void;
  registerActiveViewStateCapture(
    capture: () => Partial<Record<ViewStateKey, unknown>> | null,
  ): () => void;
}

/** Port 3: Container resize observation. */
export interface ResizeObserverPort {
  observe(
    container: HTMLElement,
    onResize: (size: { width: number; height: number }) => void,
  ): () => void;
}

/** Port 4: Cancellable web-font load completion for Monaco glyph remeasurement. */
export interface FontMetricsPort {
  whenFontLoaded(fontSize: number, fontFamily: string, onLoaded: () => void): MonacoDisposable;
}

export interface MonacoHostPorts {
  readonly isBrowser: boolean;
  readonly monacoLoader: MonacoLoaderPort;
  readonly tabState: TabStatePort;
  readonly resizeObserver: ResizeObserverPort;
  readonly fontMetrics: FontMetricsPort;
  readonly scheduleFrame?: (fn: () => void) => void;
  readonly warn?: (message: string, error?: unknown) => void;
}
