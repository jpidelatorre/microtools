import { describe, it, expect, vi, afterEach } from 'vitest';
import { computeDiffMetrics } from './diff-metrics';
import { observeMonacoResize } from './monaco-layout';
import { toMonacoTheme } from './monaco-theme';

describe('toMonacoTheme', () => {
  it('maps vs-light, hc-black, and defaults to vs-dark', () => {
    expect(toMonacoTheme('vs-light')).toBe('vs');
    expect(toMonacoTheme('hc-black')).toBe('hc-black');
    expect(toMonacoTheme('vs-dark')).toBe('vs-dark');
    expect(toMonacoTheme('unknown')).toBe('vs-dark');
  });
});

describe('computeDiffMetrics', () => {
  it('computes added, removed, and changesCount from line changes', () => {
    const metrics = computeDiffMetrics([
      {
        originalStartLineNumber: 1,
        originalEndLineNumber: 2,
        modifiedStartLineNumber: 1,
        modifiedEndLineNumber: 3,
        charChanges: undefined,
      },
      {
        originalStartLineNumber: 0,
        originalEndLineNumber: 0,
        modifiedStartLineNumber: 5,
        modifiedEndLineNumber: 6,
        charChanges: undefined,
      },
    ]);

    expect(metrics).toEqual({
      added: 5,
      removed: 2,
      changesCount: 2,
    });
  });

  it('returns zeroes for empty line changes', () => {
    expect(computeDiffMetrics([])).toEqual({
      added: 0,
      removed: 0,
      changesCount: 0,
    });
  });
});

describe('observeMonacoResize', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('observes resize, throttles via requestAnimationFrame, and disconnects on cleanup', () => {
    let observerCallback: (() => void) | null = null;
    const observe = vi.fn();
    const disconnect = vi.fn();

    class MockResizeObserver {
      constructor(cb: () => void) {
        observerCallback = cb;
      }
      observe = observe;
      disconnect = disconnect;
    }

    vi.stubGlobal('ResizeObserver', MockResizeObserver);
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0);
      return 42;
    });
    const cancelSpy = vi.fn();
    vi.stubGlobal('cancelAnimationFrame', cancelSpy);

    const container = { clientWidth: 400, clientHeight: 300 } as HTMLElement;
    const onLayout = vi.fn();

    const stop = observeMonacoResize(container, onLayout);
    expect(observe).toHaveBeenCalledWith(container);

    observerCallback!();
    expect(onLayout).toHaveBeenCalledWith({ width: 400, height: 300 });

    stop();
    expect(disconnect).toHaveBeenCalled();
  });

  it('skips onLayout when container dimensions are zero', () => {
    let observerCallback: (() => void) | null = null;

    class MockResizeObserver {
      constructor(cb: () => void) {
        observerCallback = cb;
      }
      observe = vi.fn();
      disconnect = vi.fn();
    }

    vi.stubGlobal('ResizeObserver', MockResizeObserver);
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });

    const container = { clientWidth: 0, clientHeight: 200 } as HTMLElement;
    const onLayout = vi.fn();

    const stop = observeMonacoResize(container, onLayout);
    observerCallback!();
    expect(onLayout).not.toHaveBeenCalled();
    stop();
  });
});
