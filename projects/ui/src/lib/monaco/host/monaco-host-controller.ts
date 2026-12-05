import type * as MonacoType from 'monaco-editor';
import { DiffMetrics, computeDiffMetrics } from '../diff-metrics';
import { getAdaptiveMonacoOptions } from '../monaco-config';
import {
  MonacoDiffViewState,
  MonacoDisposable,
  MonacoFontSpec,
  MonacoHostPorts,
  MonacoRuntime,
  TabStatePort,
  ViewStateKey,
} from './monaco-host-ports';

export type MonacoHostKind = 'code' | 'diff';

export interface MonacoHostCommonState {
  readonly container: HTMLElement | null;
  readonly fallback: boolean;
  readonly tabId: string | null;
  readonly language: string;
  readonly readOnly: boolean;
  readonly isMobile: boolean;
  readonly effectiveTheme: string;
  readonly font: MonacoFontSpec;
  readonly ariaLabel: string;
}

export interface CodeHostState extends MonacoHostCommonState {
  readonly value: string;
  readonly modelSlot: string;
}

export interface DiffHostState extends MonacoHostCommonState {
  readonly original: string;
  readonly modified: string;
  readonly renderSideBySide: boolean;
  readonly ignoreTrimWhitespace: boolean;
  readonly originalAriaLabel: string;
  readonly modifiedAriaLabel: string;
}

export type MonacoHostState<K extends MonacoHostKind> = K extends 'code'
  ? CodeHostState
  : DiffHostState;

export interface CodeHostCallbacks {
  readonly onValueChange: (value: string) => void;
  readonly onFallbackRequired: (reason: 'non-browser' | 'load-error', error?: unknown) => void;
}

export interface DiffHostCallbacks {
  readonly onOriginalChange: (value: string) => void;
  readonly onModifiedChange: (value: string) => void;
  readonly onDiffUpdate: (
    lineChanges: MonacoType.editor.ILineChange[],
    metrics: DiffMetrics,
  ) => void;
  readonly onFallbackRequired: (reason: 'non-browser' | 'load-error', error?: unknown) => void;
}

export type MonacoHostCallbacks<K extends MonacoHostKind> = K extends 'code'
  ? CodeHostCallbacks
  : DiffHostCallbacks;

export interface CodeHostController {
  sync(state: CodeHostState): Promise<void>;
  focus(): boolean;
  dispose(): void;
}

export interface DiffHostController {
  sync(state: DiffHostState): Promise<void>;
  focus(): boolean;
  goToDiff(direction: 'next' | 'previous'): void;
  getDiffEditor(): MonacoType.editor.IStandaloneDiffEditor | null;
  dispose(): void;
}

export type MonacoHostController<K extends MonacoHostKind> = K extends 'code'
  ? CodeHostController
  : DiffHostController;

type MonacoThemeName = 'vs' | 'vs-dark' | 'hc-black';

function toMonacoTheme(effectiveTheme: string): MonacoThemeName {
  if (effectiveTheme === 'vs-light') {
    return 'vs';
  }
  if (effectiveTheme === 'hc-black') {
    return 'hc-black';
  }
  return 'vs-dark';
}

function applyUndoableModelEdit(
  model: MonacoType.editor.ITextModel,
  nextValue: string,
  editor?: MonacoType.editor.ICodeEditor | null,
): void {
  if (model.getValue() === nextValue) {
    return;
  }

  if (
    typeof model.pushEditOperations === 'function' &&
    typeof model.getFullModelRange === 'function'
  ) {
    const beforeCursor = editor?.getSelections?.() ?? null;
    model.pushStackElement?.();
    model.pushEditOperations(
      beforeCursor,
      [
        {
          range: model.getFullModelRange(),
          text: nextValue,
          forceMoveMarkers: true,
        },
      ],
      () => beforeCursor,
    );
    model.pushStackElement?.();
    return;
  }

  model.setValue(nextValue);
}

function createMonacoModel(
  runtime: MonacoRuntime,
  value: string,
  language: string,
  tabId?: string | null,
  slot?: string,
): MonacoType.editor.ITextModel | null {
  if (typeof runtime.editor?.createModel !== 'function') {
    return null;
  }
  const uri =
    tabId && slot && typeof runtime.Uri?.parse === 'function'
      ? runtime.Uri.parse(`inmemory://tab/${encodeURIComponent(tabId)}/${encodeURIComponent(slot)}`)
      : undefined;
  return runtime.editor.createModel(value, language, uri);
}

function acquireRetainedModel(
  tabState: TabStatePort,
  runtime: MonacoRuntime,
  tabId: string,
  slot: string,
  value: string,
  language: string,
): MonacoType.editor.ITextModel | null {
  const existing = tabState.getTextModel<MonacoType.editor.ITextModel>(tabId, slot);
  if (existing) {
    if (existing.getValue() !== value) {
      applyUndoableModelEdit(existing, value);
    }
    runtime.editor?.setModelLanguage?.(existing, language);
    return existing;
  }

  const created = createMonacoModel(runtime, value, language, tabId, slot);
  if (created) {
    tabState.setTextModel(tabId, slot, created);
  }
  return created;
}

function shouldRetain(
  kind: MonacoHostKind,
  tabId: string | null,
  readOnly: boolean,
  modelSlot?: string,
): boolean {
  if (!tabId || readOnly) {
    return false;
  }
  return kind === 'diff' || Boolean(modelSlot);
}

/**
 * Creates a plain TypeScript Monaco host controller that owns async mounting,
 * cancellation, adaptive options, theme/font syncing, resize layout, model
 * retention/disposal (ADR-0008), and Tab State Registry view-state persistence.
 */
export function createMonacoHostController<K extends MonacoHostKind>(
  kind: K,
  ports: MonacoHostPorts,
  callbacks: MonacoHostCallbacks<K>,
): MonacoHostController<K> {
  const viewStateKey: ViewStateKey = kind === 'code' ? 'editorViewState' : 'diffEditorViewState';

  let destroyed = false;
  let nonBrowserNotified = false;
  let mountToken = 0;
  let initPromise: Promise<void> | null = null;
  let runtime: MonacoRuntime | null = null;
  let latestState: MonacoHostState<K> | null = null;

  let codeEditor: MonacoType.editor.IStandaloneCodeEditor | null = null;
  let diffEditor: MonacoType.editor.IStandaloneDiffEditor | null = null;
  let codeModel: MonacoType.editor.ITextModel | null = null;
  let originalModel: MonacoType.editor.ITextModel | null = null;
  let modifiedModel: MonacoType.editor.ITextModel | null = null;

  let attachedContainer: HTMLElement | null = null;
  let attachedTabId: string | null = null;
  let attachedSlot: string | null = null;
  let attachedRetained = false;

  let pendingViewState: unknown = null;
  let unregisterViewStateCapture: (() => void) | null = null;
  let activeFontLoad: MonacoDisposable | null = null;
  let editorDisposables: MonacoDisposable[] = [];
  let contentDisposables: MonacoDisposable[] = [];

  let appliedLanguage: string | null = null;
  let appliedTheme: MonacoThemeName | null = null;
  let appliedReadOnly: boolean | null = null;
  let appliedAriaLabel: string | null = null;
  let appliedFont: MonacoFontSpec | null = null;
  let appliedSideBySide: boolean | null = null;
  let appliedIgnoreTrim: boolean | null = null;
  let appliedOrigAria: string | null = null;
  let appliedModAria: string | null = null;

  function saveCurrentViewState(): unknown {
    if (kind === 'code') {
      return codeEditor?.saveViewState() ?? null;
    }
    if (!diffEditor) {
      return null;
    }
    const viewState: MonacoDiffViewState = {
      original: diffEditor.getOriginalEditor().saveViewState(),
      modified: diffEditor.getModifiedEditor().saveViewState(),
    };
    return viewState;
  }

  function restoreViewStateIntoEditor(state: unknown): void {
    if (!state) {
      return;
    }
    if (kind === 'code') {
      codeEditor?.restoreViewState(state as MonacoType.editor.ICodeEditorViewState);
      return;
    }
    if (!diffEditor) {
      return;
    }
    const diffState = state as MonacoDiffViewState;
    if (diffState.original) {
      diffEditor.getOriginalEditor().restoreViewState(diffState.original);
    }
    if (diffState.modified) {
      diffEditor.getModifiedEditor().restoreViewState(diffState.modified);
    }
  }

  function refreshViewStateCaptureRegistration(retain: boolean): void {
    unregisterViewStateCapture?.();
    unregisterViewStateCapture = null;
    if (!retain) {
      return;
    }
    unregisterViewStateCapture = ports.tabState.registerActiveViewStateCapture(() => {
      const viewState = saveCurrentViewState();
      return viewState ? { [viewStateKey]: viewState } : null;
    });
  }

  function restoreTabViewState(tabId: string): void {
    const saved = pendingViewState ?? ports.tabState.getViewState(tabId, viewStateKey);
    if (saved) {
      restoreViewStateIntoEditor(saved);
      if (kind === 'code') {
        pendingViewState = null;
      } else {
        // Keep pendingViewState in diff mode until onDidUpdateDiff settles or is cleared
        pendingViewState = saved;
      }
    }
  }

  function persistOutgoingViewState(preservePending: boolean): void {
    if (!attachedRetained || !attachedTabId) {
      return;
    }
    const viewState = saveCurrentViewState();
    if (viewState) {
      if (preservePending) {
        pendingViewState = viewState;
      }
      ports.tabState.saveViewState(attachedTabId, viewStateKey, viewState);
    }
  }

  function disposeContentDisposables(): void {
    for (const d of contentDisposables) {
      d.dispose();
    }
    contentDisposables = [];
  }

  function triggerFontLoad(font: MonacoFontSpec): void {
    if (!runtime) {
      return;
    }
    const currentRuntime = runtime;
    activeFontLoad?.dispose();
    activeFontLoad = ports.fontMetrics.whenFontLoaded(font.size, font.family, () => {
      currentRuntime.editor?.remeasureFonts?.();
    });
  }

  function attachCodeModel(state: CodeHostState): void {
    if (!codeEditor || !runtime) {
      return;
    }
    const retain = shouldRetain('code', state.tabId, state.readOnly, state.modelSlot);

    disposeContentDisposables();

    if (codeModel) {
      codeEditor.setModel?.(null);
      if (!attachedRetained) {
        codeModel.dispose?.();
      }
      codeModel = null;
    }

    const nextModel =
      retain && state.tabId
        ? acquireRetainedModel(
            ports.tabState,
            runtime,
            state.tabId,
            state.modelSlot,
            state.value,
            state.language,
          )
        : createMonacoModel(runtime, state.value, state.language);

    attachedTabId = retain ? state.tabId : null;
    attachedSlot = retain ? state.modelSlot : null;
    attachedRetained = retain && nextModel !== null;
    codeModel = nextModel;

    if (nextModel) {
      codeEditor.setModel?.(nextModel);
    }

    refreshViewStateCaptureRegistration(attachedRetained);

    if (attachedRetained && state.tabId) {
      restoreTabViewState(state.tabId);
    } else {
      pendingViewState = null;
    }
  }

  function attachDiffModels(state: DiffHostState): void {
    if (!diffEditor || !runtime) {
      return;
    }
    const retain = shouldRetain('diff', state.tabId, state.readOnly);
    const diffCallbacks = callbacks as DiffHostCallbacks;

    disposeContentDisposables();

    if (originalModel || modifiedModel) {
      diffEditor.setModel?.(null);
      if (!attachedRetained) {
        originalModel?.dispose?.();
        modifiedModel?.dispose?.();
      }
      originalModel = null;
      modifiedModel = null;
    }

    const nextOrig =
      retain && state.tabId
        ? acquireRetainedModel(
            ports.tabState,
            runtime,
            state.tabId,
            'original',
            state.original,
            state.language,
          )
        : createMonacoModel(runtime, state.original, state.language);
    const nextMod =
      retain && state.tabId
        ? acquireRetainedModel(
            ports.tabState,
            runtime,
            state.tabId,
            'modified',
            state.modified,
            state.language,
          )
        : createMonacoModel(runtime, state.modified, state.language);

    attachedTabId = retain ? state.tabId : null;
    attachedSlot = null;
    attachedRetained = retain && nextOrig !== null && nextMod !== null;
    originalModel = nextOrig;
    modifiedModel = nextMod;

    if (nextOrig && nextMod) {
      diffEditor.setModel({ original: nextOrig, modified: nextMod });
      diffEditor.getOriginalEditor?.()?.updateOptions({ ariaLabel: state.originalAriaLabel });
      diffEditor.getModifiedEditor?.()?.updateOptions({ ariaLabel: state.modifiedAriaLabel });

      contentDisposables.push(
        nextOrig.onDidChangeContent(() => {
          const val = nextOrig.getValue();
          if (latestState && (latestState as DiffHostState).original !== val) {
            diffCallbacks.onOriginalChange(val);
          }
        }),
        nextMod.onDidChangeContent(() => {
          const val = nextMod.getValue();
          if (latestState && (latestState as DiffHostState).modified !== val) {
            diffCallbacks.onModifiedChange(val);
          }
        }),
      );
    }

    refreshViewStateCaptureRegistration(attachedRetained);

    if (attachedRetained && state.tabId) {
      restoreTabViewState(state.tabId);
    } else {
      pendingViewState = null;
    }
  }

  function emitDiffMetrics(): void {
    if (!diffEditor) {
      return;
    }
    const changes = diffEditor.getLineChanges() ?? [];
    const metrics = computeDiffMetrics(changes);
    (callbacks as DiffHostCallbacks).onDiffUpdate(changes, metrics);
  }

  function reconcileMounted(state: MonacoHostState<K>): void {
    if (!runtime) {
      return;
    }
    const theme = toMonacoTheme(state.effectiveTheme);

    if (kind === 'code' && codeEditor) {
      const codeState = state as CodeHostState;
      const retain = shouldRetain('code', codeState.tabId, codeState.readOnly, codeState.modelSlot);
      const keyChanged =
        retain !== attachedRetained ||
        (retain && (codeState.tabId !== attachedTabId || codeState.modelSlot !== attachedSlot));

      if (keyChanged) {
        persistOutgoingViewState(false);
        attachCodeModel(codeState);
      } else {
        const activeModel = codeEditor.getModel?.() ?? codeModel;
        if (activeModel && typeof activeModel.getValue === 'function') {
          if (activeModel.getValue() !== codeState.value) {
            if (retain) {
              applyUndoableModelEdit(activeModel, codeState.value, codeEditor);
            } else {
              activeModel.setValue(codeState.value);
            }
          }
        } else if (codeEditor.getValue() !== codeState.value) {
          codeEditor.setValue(codeState.value);
        }
      }

      if (appliedLanguage !== codeState.language) {
        const activeModel = codeEditor.getModel?.() ?? codeModel;
        if (activeModel) {
          runtime.editor.setModelLanguage(activeModel, codeState.language);
        }
        appliedLanguage = codeState.language;
      }

      if (
        appliedReadOnly !== codeState.readOnly ||
        appliedTheme !== theme ||
        appliedAriaLabel !== codeState.ariaLabel
      ) {
        codeEditor.updateOptions({
          readOnly: codeState.readOnly,
          theme,
          ariaLabel: codeState.ariaLabel,
        });
        appliedReadOnly = codeState.readOnly;
        appliedTheme = theme;
        appliedAriaLabel = codeState.ariaLabel;
      }

      if (
        !appliedFont ||
        appliedFont.family !== codeState.font.family ||
        appliedFont.size !== codeState.font.size ||
        appliedFont.letterSpacing !== codeState.font.letterSpacing
      ) {
        const metricsChanged =
          appliedFont !== null &&
          (appliedFont.family !== codeState.font.family ||
            appliedFont.letterSpacing !== codeState.font.letterSpacing);
        codeEditor.updateOptions({
          fontFamily: codeState.font.family,
          fontSize: codeState.font.size,
          letterSpacing: codeState.font.letterSpacing,
        });
        appliedFont = { ...codeState.font };
        if (metricsChanged) {
          runtime.editor.remeasureFonts();
          triggerFontLoad(codeState.font);
        }
      }
      return;
    }

    if (kind === 'diff' && diffEditor) {
      const diffState = state as DiffHostState;
      const retain = shouldRetain('diff', diffState.tabId, diffState.readOnly);
      const keyChanged =
        retain !== attachedRetained || (retain && diffState.tabId !== attachedTabId);

      if (keyChanged) {
        persistOutgoingViewState(false);
        attachDiffModels(diffState);
      } else {
        if (originalModel && originalModel.getValue() !== diffState.original) {
          if (retain) {
            applyUndoableModelEdit(
              originalModel,
              diffState.original,
              diffEditor.getOriginalEditor?.(),
            );
          } else {
            originalModel.setValue(diffState.original);
          }
        }
        if (modifiedModel && modifiedModel.getValue() !== diffState.modified) {
          if (retain) {
            applyUndoableModelEdit(
              modifiedModel,
              diffState.modified,
              diffEditor.getModifiedEditor?.(),
            );
          } else {
            modifiedModel.setValue(diffState.modified);
          }
        }
      }

      if (appliedLanguage !== diffState.language) {
        if (originalModel) {
          runtime.editor.setModelLanguage(originalModel, diffState.language);
        }
        if (modifiedModel) {
          runtime.editor.setModelLanguage(modifiedModel, diffState.language);
        }
        appliedLanguage = diffState.language;
      }

      if (appliedTheme !== theme) {
        runtime.editor.setTheme(theme);
        appliedTheme = theme;
      }

      const sideBySide = diffState.renderSideBySide && !diffState.isMobile;
      if (
        appliedSideBySide !== sideBySide ||
        appliedIgnoreTrim !== diffState.ignoreTrimWhitespace ||
        appliedReadOnly !== diffState.readOnly
      ) {
        diffEditor.updateOptions({
          renderSideBySide: sideBySide,
          ignoreTrimWhitespace: diffState.ignoreTrimWhitespace,
          readOnly: diffState.readOnly,
          originalEditable: !diffState.readOnly,
          enableSplitViewResizing: true,
        });
        diffEditor.getOriginalEditor?.()?.updateOptions({ ariaLabel: diffState.originalAriaLabel });
        diffEditor.getModifiedEditor?.()?.updateOptions({ ariaLabel: diffState.modifiedAriaLabel });
        appliedSideBySide = sideBySide;
        appliedIgnoreTrim = diffState.ignoreTrimWhitespace;
        appliedReadOnly = diffState.readOnly;
        appliedOrigAria = diffState.originalAriaLabel;
        appliedModAria = diffState.modifiedAriaLabel;
      } else if (
        appliedOrigAria !== diffState.originalAriaLabel ||
        appliedModAria !== diffState.modifiedAriaLabel
      ) {
        diffEditor.getOriginalEditor?.()?.updateOptions({ ariaLabel: diffState.originalAriaLabel });
        diffEditor.getModifiedEditor?.()?.updateOptions({ ariaLabel: diffState.modifiedAriaLabel });
        appliedOrigAria = diffState.originalAriaLabel;
        appliedModAria = diffState.modifiedAriaLabel;
      }

      if (
        !appliedFont ||
        appliedFont.family !== diffState.font.family ||
        appliedFont.size !== diffState.font.size ||
        appliedFont.letterSpacing !== diffState.font.letterSpacing
      ) {
        const metricsChanged =
          appliedFont !== null &&
          (appliedFont.family !== diffState.font.family ||
            appliedFont.letterSpacing !== diffState.font.letterSpacing);
        diffEditor.updateOptions({
          fontFamily: diffState.font.family,
          fontSize: diffState.font.size,
          letterSpacing: diffState.font.letterSpacing,
        });
        diffEditor.getOriginalEditor?.()?.updateOptions({ ariaLabel: diffState.originalAriaLabel });
        diffEditor.getModifiedEditor?.()?.updateOptions({ ariaLabel: diffState.modifiedAriaLabel });
        appliedFont = { ...diffState.font };
        if (metricsChanged) {
          runtime.editor.remeasureFonts();
          triggerFontLoad(diffState.font);
        }
      }
    }
  }

  function cleanupMonaco(preservePending: boolean): void {
    mountToken++;
    initPromise = null;

    persistOutgoingViewState(preservePending);
    if (!preservePending) {
      pendingViewState = null;
    }

    unregisterViewStateCapture?.();
    unregisterViewStateCapture = null;

    activeFontLoad?.dispose();
    activeFontLoad = null;

    disposeContentDisposables();

    for (const d of editorDisposables) {
      d.dispose();
    }
    editorDisposables = [];

    if (codeEditor) {
      if (attachedRetained) {
        codeEditor.setModel?.(null);
      }
      codeEditor.dispose();
      if (!attachedRetained && codeModel) {
        codeModel.dispose?.();
      }
      codeEditor = null;
      codeModel = null;
    }

    if (diffEditor) {
      if (attachedRetained) {
        diffEditor.setModel?.(null);
      }
      diffEditor.dispose();
      diffEditor = null;
    }

    if (originalModel) {
      if (!attachedRetained) {
        originalModel.dispose?.();
      }
      originalModel = null;
    }

    if (modifiedModel) {
      if (!attachedRetained) {
        modifiedModel.dispose?.();
      }
      modifiedModel = null;
    }

    attachedContainer = null;
    attachedTabId = null;
    attachedSlot = null;
    attachedRetained = false;
    appliedLanguage = null;
    appliedTheme = null;
    appliedReadOnly = null;
    appliedAriaLabel = null;
    appliedFont = null;
    appliedSideBySide = null;
    appliedIgnoreTrim = null;
    appliedOrigAria = null;
    appliedModAria = null;
  }

  function mountEditor(initialState: MonacoHostState<K>): Promise<void> {
    if (initPromise) {
      return initPromise;
    }
    if (!initialState.container || initialState.fallback || destroyed) {
      return Promise.resolve();
    }

    const token = mountToken;
    initPromise = (async () => {
      try {
        const loaded = await ports.monacoLoader.load();
        const current = latestState ?? initialState;
        if (destroyed || current.fallback || !current.container || token !== mountToken) {
          return;
        }
        runtime = loaded;

        const theme = toMonacoTheme(current.effectiveTheme);
        const options = getAdaptiveMonacoOptions({
          isMobile: current.isMobile,
          language: current.language,
          readOnly: current.readOnly,
          theme,
        });

        appliedLanguage = current.language;
        appliedTheme = theme;
        appliedReadOnly = current.readOnly;
        appliedAriaLabel = current.ariaLabel;
        appliedFont = { ...current.font };
        attachedContainer = current.container;

        if (kind === 'code') {
          const codeState = current as CodeHostState;
          const retain = shouldRetain(
            'code',
            codeState.tabId,
            codeState.readOnly,
            codeState.modelSlot,
          );
          const textModel =
            retain && codeState.tabId
              ? acquireRetainedModel(
                  ports.tabState,
                  loaded,
                  codeState.tabId,
                  codeState.modelSlot,
                  codeState.value,
                  codeState.language,
                )
              : createMonacoModel(loaded, codeState.value, codeState.language);

          attachedTabId = retain ? codeState.tabId : null;
          attachedSlot = retain ? codeState.modelSlot : null;
          attachedRetained = retain && textModel !== null;
          codeModel = textModel;

          const editor = loaded.editor.create(codeState.container!, {
            ...options,
            fontFamily: codeState.font.family,
            fontSize: codeState.font.size,
            letterSpacing: codeState.font.letterSpacing,
            ariaLabel: codeState.ariaLabel,
            automaticLayout: false,
            ...(textModel ? { model: textModel } : { value: codeState.value }),
          });
          codeEditor = editor;

          triggerFontLoad(codeState.font);
          refreshViewStateCaptureRegistration(attachedRetained);

          if (attachedRetained && codeState.tabId) {
            restoreTabViewState(codeState.tabId);
          } else {
            pendingViewState = null;
          }

          const codeCallbacks = callbacks as CodeHostCallbacks;
          editorDisposables.push(
            editor.onDidChangeModelContent(() => {
              const nextVal = editor.getValue();
              if (latestState && (latestState as CodeHostState).value !== nextVal) {
                codeCallbacks.onValueChange(nextVal);
              }
            }),
          );

          const stopResize = ports.resizeObserver.observe(codeState.container!, (size) => {
            codeEditor?.layout(size);
          });
          editorDisposables.push({ dispose: stopResize });
        } else {
          const diffState = current as DiffHostState;
          const sideBySide = diffState.renderSideBySide && !diffState.isMobile;
          appliedSideBySide = sideBySide;
          appliedIgnoreTrim = diffState.ignoreTrimWhitespace;
          appliedOrigAria = diffState.originalAriaLabel;
          appliedModAria = diffState.modifiedAriaLabel;

          loaded.editor.setTheme(theme);
          const editor = loaded.editor.createDiffEditor(diffState.container!, {
            ...options,
            fontFamily: diffState.font.family,
            fontSize: diffState.font.size,
            letterSpacing: diffState.font.letterSpacing,
            renderSideBySide: sideBySide,
            readOnly: diffState.readOnly,
            originalEditable: !diffState.readOnly,
            ignoreTrimWhitespace: diffState.ignoreTrimWhitespace,
            enableSplitViewResizing: true,
            automaticLayout: false,
          });
          diffEditor = editor;

          triggerFontLoad(diffState.font);
          attachDiffModels(diffState);

          editorDisposables.push(
            editor.onDidUpdateDiff(() => {
              emitDiffMetrics();
              if (pendingViewState && attachedRetained) {
                restoreViewStateIntoEditor(pendingViewState);
                pendingViewState = null;
              }
            }),
          );

          emitDiffMetrics();
          if (pendingViewState && attachedRetained) {
            restoreViewStateIntoEditor(pendingViewState);
            pendingViewState = null;
          }

          const stopResize = ports.resizeObserver.observe(diffState.container!, (size) => {
            diffEditor?.layout(size);
          });
          editorDisposables.push({ dispose: stopResize });
        }

        if (
          latestState &&
          latestState !== current &&
          !latestState.fallback &&
          latestState.container
        ) {
          reconcileMounted(latestState);
        }
      } catch (err) {
        if (!destroyed && token === mountToken) {
          ports.warn?.(
            `Monaco ${kind} editor initialization failed, falling back to plain text:`,
            err,
          );
          cleanupMonaco(false);
          callbacks.onFallbackRequired('load-error', err);
        }
      } finally {
        initPromise = null;
      }
    })();

    return initPromise;
  }

  function sync(state: MonacoHostState<K>): Promise<void> {
    if (destroyed) {
      return Promise.resolve();
    }
    latestState = state;

    if (!ports.isBrowser) {
      if (!nonBrowserNotified) {
        nonBrowserNotified = true;
        callbacks.onFallbackRequired('non-browser');
      }
      return Promise.resolve();
    }

    if (state.fallback || !state.container) {
      cleanupMonaco(true);
      return Promise.resolve();
    }

    if ((codeEditor || diffEditor) && attachedContainer && attachedContainer !== state.container) {
      cleanupMonaco(true);
    }

    if (codeEditor || diffEditor) {
      reconcileMounted(state);
      return Promise.resolve();
    }

    return mountEditor(state);
  }

  function focus(): boolean {
    if (destroyed) {
      return false;
    }
    if (kind === 'code') {
      if (!codeEditor) {
        return false;
      }
      codeEditor.focus();
      return true;
    }
    if (!diffEditor) {
      return false;
    }
    const modifiedEditor = diffEditor.getModifiedEditor?.();
    if (modifiedEditor && typeof modifiedEditor.focus === 'function') {
      modifiedEditor.focus();
      ports.scheduleFrame?.(() => modifiedEditor.focus());
      return true;
    }
    if (typeof diffEditor.focus === 'function') {
      diffEditor.focus();
      return true;
    }
    return false;
  }

  function dispose(): void {
    if (destroyed) {
      return;
    }
    destroyed = true;
    cleanupMonaco(false);
  }

  if (kind === 'code') {
    return {
      sync,
      focus,
      dispose,
    } as MonacoHostController<K>;
  }

  return {
    sync,
    focus,
    goToDiff(direction: 'next' | 'previous'): void {
      if (!destroyed) {
        diffEditor?.goToDiff(direction);
      }
    },
    getDiffEditor(): MonacoType.editor.IStandaloneDiffEditor | null {
      return diffEditor;
    },
    dispose,
  } as MonacoHostController<K>;
}
