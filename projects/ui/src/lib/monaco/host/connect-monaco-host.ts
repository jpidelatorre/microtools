import { isPlatformBrowser } from '@angular/common';
import {
  DestroyRef,
  ElementRef,
  InputSignal,
  ModelSignal,
  PLATFORM_ID,
  Signal,
  WritableSignal,
  afterRenderEffect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { LayoutService, TabStateRegistryService, ThemeService } from '@microtools/core';
import type * as MonacoType from 'monaco-editor';
import { DiffMetrics } from '../diff-metrics';
import { MonacoLoaderService } from '../monaco-loader';
import {
  CodeHostController,
  DiffHostController,
  createMonacoHostController,
} from './monaco-host-controller';
import {
  FontMetricsPort,
  MonacoDisposable,
  MonacoHostPorts,
  MonacoLoaderPort,
  MonacoRuntime,
  ResizeObserverPort,
  TabStatePort,
} from './monaco-host-ports';

export interface CodeBridgeBindings {
  readonly container: Signal<ElementRef<HTMLElement> | undefined>;
  readonly value: ModelSignal<string>;
  readonly language: InputSignal<string>;
  readonly readOnly: InputSignal<boolean>;
  readonly ariaLabel: InputSignal<string>;
  readonly tabId: InputSignal<string | null>;
  readonly modelSlot: InputSignal<string>;
  readonly useNativeFallback: ModelSignal<boolean>;
}

export interface DiffBridgeBindings {
  readonly container: Signal<ElementRef<HTMLElement> | undefined>;
  readonly original: ModelSignal<string>;
  readonly modified: ModelSignal<string>;
  readonly language: InputSignal<string>;
  readonly readOnly: InputSignal<boolean>;
  readonly renderSideBySide: InputSignal<boolean>;
  readonly ignoreTrimWhitespace: InputSignal<boolean>;
  readonly ariaLabel: InputSignal<string>;
  readonly originalAriaLabel: InputSignal<string>;
  readonly modifiedAriaLabel: InputSignal<string>;
  readonly tabId: InputSignal<string | null>;
  readonly useNativeFallback: ModelSignal<boolean>;
  readonly onDiffMetrics?: (metrics: DiffMetrics) => void;
}

export interface CodeBridgeHandle {
  readonly isMobile: Signal<boolean>;
  focus(): boolean;
}

export interface DiffBridgeHandle {
  readonly isMobile: Signal<boolean>;
  readonly lineChanges: WritableSignal<MonacoType.editor.ILineChange[]>;
  readonly diffMetrics: WritableSignal<DiffMetrics>;
  focus(): boolean;
  nextChange(): void;
  prevChange(): void;
  getDiffEditor(): MonacoType.editor.IStandaloneDiffEditor | null;
}

function createBrowserResizeAdapter(): ResizeObserverPort {
  return {
    observe(container, onResize) {
      if (typeof ResizeObserver === 'undefined') {
        return () => {};
      }
      let rafId: number | undefined;
      const observer = new ResizeObserver(() => {
        if (rafId !== undefined) {
          cancelAnimationFrame(rafId);
        }
        rafId = requestAnimationFrame(() => {
          rafId = undefined;
          const width = container.clientWidth;
          const height = container.clientHeight;
          if (width > 0 && height > 0) {
            onResize({ width, height });
          }
        });
      });
      observer.observe(container);
      return () => {
        if (rafId !== undefined) {
          cancelAnimationFrame(rafId);
          rafId = undefined;
        }
        observer.disconnect();
      };
    },
  };
}

function createBrowserFontMetricsAdapter(): FontMetricsPort {
  return {
    whenFontLoaded(fontSize, fontFamily, onLoaded): MonacoDisposable {
      let cancelled = false;
      if (typeof document !== 'undefined' && document.fonts?.load) {
        void document.fonts
          .load(`${fontSize}px ${fontFamily}`)
          .then(() => {
            if (!cancelled) {
              onLoaded();
            }
          })
          .catch(() => {});
      }
      return {
        dispose() {
          cancelled = true;
        },
      };
    },
  };
}

function createTabStateAdapter(registry: TabStateRegistryService): TabStatePort {
  return {
    getTextModel(tabId, slot) {
      return registry.getTextModel(tabId, slot);
    },
    setTextModel(tabId, slot, model) {
      registry.setTextModel(tabId, slot, model);
    },
    getViewState(tabId, key) {
      return registry.getTabState(tabId)?.[key];
    },
    saveViewState(tabId, key, state) {
      registry.saveTabSnapshot(tabId, { [key]: state });
    },
    registerActiveViewStateCapture(capture) {
      return registry.registerActiveViewStateCapture(capture);
    },
  };
}

function createMonacoLoaderAdapter(loader: MonacoLoaderService): MonacoLoaderPort {
  return {
    load: () => loader.loadMonaco() as Promise<MonacoRuntime>,
  };
}

function createAngularPorts(): {
  ports: MonacoHostPorts;
  layoutService: LayoutService;
  themeService: ThemeService;
  destroyRef: DestroyRef;
} {
  const destroyRef = inject(DestroyRef);
  const platformId = inject(PLATFORM_ID);
  const layoutService = inject(LayoutService);
  const themeService = inject(ThemeService);
  const monacoLoader = inject(MonacoLoaderService);
  const tabStateRegistry = inject(TabStateRegistryService);

  const ports: MonacoHostPorts = {
    isBrowser: isPlatformBrowser(platformId),
    monacoLoader: createMonacoLoaderAdapter(monacoLoader),
    tabState: createTabStateAdapter(tabStateRegistry),
    resizeObserver: createBrowserResizeAdapter(),
    fontMetrics: createBrowserFontMetricsAdapter(),
    scheduleFrame:
      typeof requestAnimationFrame === 'function' ? (fn) => requestAnimationFrame(fn) : undefined,
    warn: (message, error) => console.warn(message, error),
  };

  return { ports, layoutService, themeService, destroyRef };
}

export function connectMonacoHost(bindings: CodeBridgeBindings): CodeBridgeHandle;
export function connectMonacoHost(bindings: DiffBridgeBindings): DiffBridgeHandle;
export function connectMonacoHost(
  bindings: CodeBridgeBindings | DiffBridgeBindings,
): CodeBridgeHandle | DiffBridgeHandle {
  const { ports, layoutService, themeService, destroyRef } = createAngularPorts();

  if (!ports.isBrowser) {
    bindings.useNativeFallback.set(true);
  }

  if ('value' in bindings) {
    const controller: CodeHostController = createMonacoHostController('code', ports, {
      onValueChange: (next) => {
        if (bindings.value() !== next) {
          bindings.value.set(next);
        }
      },
      onFallbackRequired: () => {
        bindings.useNativeFallback.set(true);
      },
    });

    destroyRef.onDestroy(() => controller.dispose());

    afterRenderEffect(() => {
      const container = bindings.container()?.nativeElement ?? null;
      const fallback = bindings.useNativeFallback();
      const tabId = bindings.tabId();
      const modelSlot = bindings.modelSlot();
      const value = bindings.value() ?? '';
      const language = bindings.language();
      const readOnly = bindings.readOnly();
      const ariaLabel = bindings.ariaLabel();
      const isMobile = layoutService.isMobile();
      const effectiveTheme = themeService.effectiveTheme();
      const font = themeService.editorFont();

      untracked(() => {
        void controller.sync({
          container,
          fallback,
          tabId,
          modelSlot,
          value,
          language,
          readOnly,
          ariaLabel,
          isMobile,
          effectiveTheme,
          font,
        });
      });
    });

    return {
      isMobile: layoutService.isMobile,
      focus: () => controller.focus(),
    };
  }

  const lineChanges = signal<MonacoType.editor.ILineChange[]>([]);
  const diffMetrics = signal<DiffMetrics>({ added: 0, removed: 0, changesCount: 0 });

  const controller: DiffHostController = createMonacoHostController('diff', ports, {
    onOriginalChange: (next) => {
      if (bindings.original() !== next) {
        bindings.original.set(next);
      }
    },
    onModifiedChange: (next) => {
      if (bindings.modified() !== next) {
        bindings.modified.set(next);
      }
    },
    onDiffUpdate: (changes, metrics) => {
      lineChanges.set(changes);
      diffMetrics.set(metrics);
      bindings.onDiffMetrics?.(metrics);
    },
    onFallbackRequired: () => {
      bindings.useNativeFallback.set(true);
    },
  });

  destroyRef.onDestroy(() => controller.dispose());

  afterRenderEffect(() => {
    const container = bindings.container()?.nativeElement ?? null;
    const fallback = bindings.useNativeFallback();
    const tabId = bindings.tabId();
    const original = bindings.original() ?? '';
    const modified = bindings.modified() ?? '';
    const language = bindings.language();
    const readOnly = bindings.readOnly();
    const renderSideBySide = bindings.renderSideBySide();
    const ignoreTrimWhitespace = bindings.ignoreTrimWhitespace();
    const ariaLabel = bindings.ariaLabel();
    const originalAriaLabel = bindings.originalAriaLabel();
    const modifiedAriaLabel = bindings.modifiedAriaLabel();
    const isMobile = layoutService.isMobile();
    const effectiveTheme = themeService.effectiveTheme();
    const font = themeService.editorFont();

    untracked(() => {
      void controller.sync({
        container,
        fallback,
        tabId,
        original,
        modified,
        language,
        readOnly,
        renderSideBySide,
        ignoreTrimWhitespace,
        ariaLabel,
        originalAriaLabel,
        modifiedAriaLabel,
        isMobile,
        effectiveTheme,
        font,
      });
    });
  });

  return {
    isMobile: layoutService.isMobile,
    lineChanges,
    diffMetrics,
    focus: () => controller.focus(),
    nextChange: () => controller.goToDiff('next'),
    prevChange: () => controller.goToDiff('previous'),
    getDiffEditor: () => controller.getDiffEditor(),
  };
}
