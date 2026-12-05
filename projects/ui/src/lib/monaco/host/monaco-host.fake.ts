import type * as MonacoType from 'monaco-editor';
import {
  FontMetricsPort,
  MonacoHostPorts,
  MonacoRuntime,
  ResizeObserverPort,
  TabStatePort,
  ViewStateKey,
} from './monaco-host-ports';

export interface FakeTextModel {
  readonly uri?: { toString(): string };
  language: string;
  disposed: boolean;
  pushEditOperationsCount: number;
  setValueCount: number;
  getValue(): string;
  setValue(next: string): void;
  getFullModelRange(): unknown;
  pushStackElement(): void;
  pushEditOperations(
    _beforeCursor: unknown,
    edits: Array<{ text: string }>,
    _computeCursor: () => unknown,
  ): void;
  onDidChangeContent(listener: () => void): { dispose(): void };
  simulateUserEdit(next: string): void;
  dispose(): void;
}

export interface FakeCodeEditor {
  disposed: boolean;
  detachedBeforeDispose: boolean;
  focusCount: number;
  lastLayout: { width: number; height: number } | null;
  lastOptions: Record<string, unknown> | null;
  restoredViewStates: unknown[];
  getModel(): FakeTextModel | null;
  setModel(model: FakeTextModel | null): void;
  getValue(): string;
  setValue(next: string): void;
  getSelections(): unknown[];
  updateOptions(opts: Record<string, unknown>): void;
  layout(size: { width: number; height: number }): void;
  focus(): void;
  saveViewState(): unknown;
  restoreViewState(state: unknown): void;
  setSimulatedViewState(state: unknown): void;
  onDidChangeModelContent(listener: () => void): { dispose(): void };
  dispose(): void;
}

export interface FakeDiffEditor {
  disposed: boolean;
  detachedBeforeDispose: boolean;
  focusCount: number;
  lastLayout: { width: number; height: number } | null;
  lastOptions: Record<string, unknown> | null;
  goToDiffCalls: Array<'next' | 'previous'>;
  getOriginalEditor(): FakeCodeEditor;
  getModifiedEditor(): FakeCodeEditor;
  setModel(models: { original: FakeTextModel; modified: FakeTextModel } | null): void;
  updateOptions(opts: Record<string, unknown>): void;
  layout(size: { width: number; height: number }): void;
  focus(): void;
  goToDiff(direction: 'next' | 'previous'): void;
  getLineChanges(): MonacoType.editor.ILineChange[];
  onDidUpdateDiff(listener: () => void): { dispose(): void };
  emitDiffUpdate(changes: MonacoType.editor.ILineChange[]): void;
  dispose(): void;
}

export interface FakeMonacoState {
  readonly runtime: MonacoRuntime;
  readonly editors: FakeCodeEditor[];
  readonly diffEditors: FakeDiffEditor[];
  readonly models: FakeTextModel[];
  readonly lastEditor: FakeCodeEditor | undefined;
  readonly lastDiffEditor: FakeDiffEditor | undefined;
  remeasureFontsCount: number;
  lastTheme: string | null;
  getModelByUri(uri: string): FakeTextModel | undefined;
  deferLoad(): { resolve(): void; reject(err: unknown): void };
  failNextLoad(err: unknown): void;
}

export interface FakeTabStateHandle extends TabStatePort {
  captureActiveViewState(): Partial<Record<ViewStateKey, unknown>> | null;
  hasActiveCapture(): boolean;
  disposeTabModels(tabId: string): void;
}

export interface FakeResizeHandle extends ResizeObserverPort {
  activeObserverCount: number;
  triggerResize(width: number, height: number): void;
}

export interface FakeFontMetricsHandle extends FontMetricsPort {
  pendingCount: number;
  flushAll(): void;
}

export interface FakeMonacoHostEnv {
  readonly ports: MonacoHostPorts;
  readonly monaco: FakeMonacoState;
  readonly tabState: FakeTabStateHandle;
  readonly resize: FakeResizeHandle;
  readonly fonts: FakeFontMetricsHandle;
  readonly warnings: Array<{ message: string; error: unknown }>;
}

function createFakeTextModel(
  initialValue: string,
  initialLanguage: string,
  uri?: { toString(): string },
): FakeTextModel {
  let value = initialValue;
  const listeners = new Set<() => void>();

  const model: FakeTextModel = {
    uri,
    language: initialLanguage,
    disposed: false,
    pushEditOperationsCount: 0,
    setValueCount: 0,
    getValue: () => value,
    setValue(next) {
      model.setValueCount++;
      value = next;
      for (const listener of listeners) listener();
    },
    getFullModelRange: () => ({
      startLineNumber: 1,
      startColumn: 1,
      endLineNumber: 1,
      endColumn: 1,
    }),
    pushStackElement() {},
    pushEditOperations(_beforeCursor, edits) {
      model.pushEditOperationsCount++;
      if (edits.length > 0) {
        value = edits[0].text;
      }
      for (const listener of listeners) listener();
    },
    onDidChangeContent(listener) {
      listeners.add(listener);
      return { dispose: () => listeners.delete(listener) };
    },
    simulateUserEdit(next) {
      value = next;
      for (const listener of listeners) listener();
    },
    dispose() {
      model.disposed = true;
      listeners.clear();
    },
  };

  return model;
}

function createFakeCodeEditor(initialModel: FakeTextModel | null): FakeCodeEditor {
  let currentModel: FakeTextModel | null = initialModel;
  let simulatedViewState: unknown = null;
  let contentSub: { dispose(): void } | null = null;
  const contentListeners = new Set<() => void>();

  const bindModelContent = () => {
    contentSub?.dispose();
    contentSub = currentModel
      ? currentModel.onDidChangeContent(() => {
          for (const l of contentListeners) l();
        })
      : null;
  };
  bindModelContent();

  const editor: FakeCodeEditor = {
    disposed: false,
    detachedBeforeDispose: false,
    focusCount: 0,
    lastLayout: null,
    lastOptions: null,
    restoredViewStates: [],
    getModel: () => currentModel,
    setModel(model) {
      currentModel = model;
      bindModelContent();
    },
    getValue: () => currentModel?.getValue() ?? '',
    setValue(next) {
      currentModel?.setValue(next);
    },
    getSelections: () => [],
    updateOptions(opts) {
      editor.lastOptions = { ...(editor.lastOptions ?? {}), ...opts };
    },
    layout(size) {
      editor.lastLayout = size;
    },
    focus() {
      editor.focusCount++;
    },
    saveViewState: () => simulatedViewState,
    restoreViewState(state) {
      editor.restoredViewStates.push(state);
    },
    setSimulatedViewState(state) {
      simulatedViewState = state;
    },
    onDidChangeModelContent(listener) {
      contentListeners.add(listener);
      return { dispose: () => contentListeners.delete(listener) };
    },
    dispose() {
      editor.detachedBeforeDispose = currentModel === null;
      editor.disposed = true;
      contentSub?.dispose();
      contentListeners.clear();
    },
  };

  return editor;
}

function createFakeDiffEditor(): FakeDiffEditor {
  const originalEditor = createFakeCodeEditor(null);
  const modifiedEditor = createFakeCodeEditor(null);
  let hasModels = false;
  let lineChanges: MonacoType.editor.ILineChange[] = [];
  const diffListeners = new Set<() => void>();

  const diffEditor: FakeDiffEditor = {
    disposed: false,
    detachedBeforeDispose: false,
    focusCount: 0,
    lastLayout: null,
    lastOptions: null,
    goToDiffCalls: [],
    getOriginalEditor: () => originalEditor,
    getModifiedEditor: () => modifiedEditor,
    setModel(models) {
      if (models === null) {
        hasModels = false;
        originalEditor.setModel(null);
        modifiedEditor.setModel(null);
        return;
      }
      hasModels = true;
      originalEditor.setModel(models.original);
      modifiedEditor.setModel(models.modified);
    },
    updateOptions(opts) {
      diffEditor.lastOptions = { ...(diffEditor.lastOptions ?? {}), ...opts };
    },
    layout(size) {
      diffEditor.lastLayout = size;
    },
    focus() {
      diffEditor.focusCount++;
    },
    goToDiff(direction) {
      diffEditor.goToDiffCalls.push(direction);
    },
    getLineChanges: () => lineChanges,
    onDidUpdateDiff(listener) {
      diffListeners.add(listener);
      return { dispose: () => diffListeners.delete(listener) };
    },
    emitDiffUpdate(changes) {
      lineChanges = changes;
      for (const l of diffListeners) l();
    },
    dispose() {
      diffEditor.detachedBeforeDispose = !hasModels;
      diffEditor.disposed = true;
      diffListeners.clear();
    },
  };

  return diffEditor;
}

/**
 * Creates a deterministic, zero-Angular fake environment for testing the
 * deepened Monaco host controller in pure Vitest.
 */
export function createFakeMonacoHostPorts(options?: { isBrowser?: boolean }): FakeMonacoHostEnv {
  const editors: FakeCodeEditor[] = [];
  const diffEditors: FakeDiffEditor[] = [];
  const models: FakeTextModel[] = [];
  const warnings: Array<{ message: string; error: unknown }> = [];

  let nextFailure: unknown = null;
  let hasNextFailure = false;
  let deferredLoad: {
    promise: Promise<MonacoRuntime>;
    resolve: (r: MonacoRuntime) => void;
    reject: (e: unknown) => void;
  } | null = null;

  const runtime: MonacoRuntime = {
    Uri: {
      parse: (value: string) => ({ toString: () => value }) as unknown as MonacoType.Uri,
    },
    editor: {
      create(_container, opts) {
        const model = (opts.model as FakeTextModel | undefined) ?? null;
        const editor = createFakeCodeEditor(model);
        editor.lastOptions = { ...opts };
        editors.push(editor);
        return editor as unknown as MonacoType.editor.IStandaloneCodeEditor;
      },
      createDiffEditor(_container, opts) {
        const editor = createFakeDiffEditor();
        editor.lastOptions = { ...opts };
        diffEditors.push(editor);
        return editor as unknown as MonacoType.editor.IStandaloneDiffEditor;
      },
      createModel(value, language = 'plaintext', uri) {
        const model = createFakeTextModel(
          value,
          language,
          uri as unknown as { toString(): string } | undefined,
        );
        models.push(model);
        return model as unknown as MonacoType.editor.ITextModel;
      },
      setModelLanguage(model, languageId) {
        (model as unknown as FakeTextModel).language = languageId;
      },
      setTheme(themeName) {
        monaco.lastTheme = themeName;
      },
      remeasureFonts() {
        monaco.remeasureFontsCount++;
      },
    },
  };

  const monaco: FakeMonacoState = {
    runtime,
    editors,
    diffEditors,
    models,
    get lastEditor() {
      return editors.at(-1);
    },
    get lastDiffEditor() {
      return diffEditors.at(-1);
    },
    remeasureFontsCount: 0,
    lastTheme: null,
    getModelByUri(uri) {
      return models.find((m) => m.uri?.toString() === uri);
    },
    deferLoad() {
      let resolveFn!: (r: MonacoRuntime) => void;
      let rejectFn!: (e: unknown) => void;
      const promise = new Promise<MonacoRuntime>((res, rej) => {
        resolveFn = res;
        rejectFn = rej;
      });
      deferredLoad = { promise, resolve: resolveFn, reject: rejectFn };
      return {
        resolve: () => {
          const current = deferredLoad;
          deferredLoad = null;
          current?.resolve(runtime);
        },
        reject: (err: unknown) => {
          const current = deferredLoad;
          deferredLoad = null;
          current?.reject(err);
        },
      };
    },
    failNextLoad(err) {
      hasNextFailure = true;
      nextFailure = err;
    },
  };

  const retainedModels = new Map<string, FakeTextModel>();
  const viewStates = new Map<string, Partial<Record<ViewStateKey, unknown>>>();
  let activeCapture: (() => Partial<Record<ViewStateKey, unknown>> | null) | null = null;

  const tabState: FakeTabStateHandle = {
    getTextModel(tabId, slot) {
      return retainedModels.get(`${tabId}:${slot}`) as never;
    },
    setTextModel(tabId, slot, model) {
      retainedModels.set(`${tabId}:${slot}`, model as unknown as FakeTextModel);
    },
    getViewState(tabId, key) {
      return viewStates.get(tabId)?.[key];
    },
    saveViewState(tabId, key, state) {
      const existing = viewStates.get(tabId) ?? {};
      viewStates.set(tabId, { ...existing, [key]: state });
    },
    registerActiveViewStateCapture(capture) {
      activeCapture = capture;
      return () => {
        if (activeCapture === capture) {
          activeCapture = null;
        }
      };
    },
    captureActiveViewState() {
      return activeCapture ? activeCapture() : null;
    },
    hasActiveCapture() {
      return activeCapture !== null;
    },
    disposeTabModels(tabId) {
      const prefix = `${tabId}:`;
      for (const [key, model] of retainedModels.entries()) {
        if (key.startsWith(prefix)) {
          model.dispose();
          retainedModels.delete(key);
        }
      }
    },
  };

  const resizeListeners = new Set<(size: { width: number; height: number }) => void>();
  const resize: FakeResizeHandle = {
    activeObserverCount: 0,
    observe(_container, onResize) {
      resizeListeners.add(onResize);
      resize.activeObserverCount = resizeListeners.size;
      return () => {
        resizeListeners.delete(onResize);
        resize.activeObserverCount = resizeListeners.size;
      };
    },
    triggerResize(width, height) {
      for (const listener of resizeListeners) {
        listener({ width, height });
      }
    },
  };

  const fontCallbacks = new Set<{ cancelled: boolean; cb: () => void }>();
  const fonts: FakeFontMetricsHandle = {
    get pendingCount() {
      let count = 0;
      for (const entry of fontCallbacks) {
        if (!entry.cancelled) count++;
      }
      return count;
    },
    whenFontLoaded(_fontSize, _fontFamily, onLoaded) {
      const entry = { cancelled: false, cb: onLoaded };
      fontCallbacks.add(entry);
      return {
        dispose() {
          entry.cancelled = true;
          fontCallbacks.delete(entry);
        },
      };
    },
    flushAll() {
      const snapshot = [...fontCallbacks];
      fontCallbacks.clear();
      for (const entry of snapshot) {
        if (!entry.cancelled) {
          entry.cb();
        }
      }
    },
  };

  const ports: MonacoHostPorts = {
    isBrowser: options?.isBrowser ?? true,
    monacoLoader: {
      async load() {
        if (hasNextFailure) {
          hasNextFailure = false;
          throw nextFailure;
        }
        if (deferredLoad) {
          return deferredLoad.promise;
        }
        return runtime;
      },
    },
    tabState,
    resizeObserver: resize,
    fontMetrics: fonts,
    scheduleFrame: (fn) => fn(),
    warn: (message, error) => warnings.push({ message, error }),
  };

  return { ports, monaco, tabState, resize, fonts, warnings };
}
