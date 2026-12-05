import { describe, expect, it, vi } from 'vitest';
import { CodeHostState, DiffHostState, createMonacoHostController } from './monaco-host-controller';
import { createFakeMonacoHostPorts } from './monaco-host.fake';

function makeCodeState(overrides: Partial<CodeHostState> = {}): CodeHostState {
  return {
    container: {} as HTMLElement,
    fallback: false,
    tabId: 'tab-1',
    modelSlot: 'input',
    value: 'initial',
    language: 'json',
    readOnly: false,
    isMobile: false,
    effectiveTheme: 'vs-dark',
    font: { family: 'JetBrains Mono', size: 14, letterSpacing: 0 },
    ariaLabel: 'Code editor',
    ...overrides,
  };
}

function makeDiffState(overrides: Partial<DiffHostState> = {}): DiffHostState {
  return {
    container: {} as HTMLElement,
    fallback: false,
    tabId: 'diff-1',
    original: 'left',
    modified: 'right',
    language: 'plaintext',
    readOnly: false,
    renderSideBySide: true,
    ignoreTrimWhitespace: true,
    isMobile: false,
    effectiveTheme: 'vs-dark',
    font: { family: 'JetBrains Mono', size: 14, letterSpacing: 0 },
    ariaLabel: 'Diff editor',
    originalAriaLabel: 'Original text',
    modifiedAriaLabel: 'Modified text',
    ...overrides,
  };
}

describe('MonacoHostController (pure TypeScript, zero Angular)', () => {
  it('triggers non-browser fallback without loading Monaco (ADR-0002)', async () => {
    const fake = createFakeMonacoHostPorts({ isBrowser: false });
    const onFallbackRequired = vi.fn();
    const host = createMonacoHostController('code', fake.ports, {
      onValueChange: vi.fn(),
      onFallbackRequired,
    });

    await host.sync(makeCodeState());
    await host.sync(makeCodeState());

    expect(onFallbackRequired).toHaveBeenCalledTimes(1);
    expect(onFallbackRequired).toHaveBeenCalledWith('non-browser');
    expect(fake.monaco.editors).toHaveLength(0);
    host.dispose();
  });

  it('triggers load-error fallback and logs warning when Monaco fails to load', async () => {
    const fake = createFakeMonacoHostPorts();
    fake.monaco.failNextLoad(new Error('network down'));
    const onFallbackRequired = vi.fn();
    const host = createMonacoHostController('code', fake.ports, {
      onValueChange: vi.fn(),
      onFallbackRequired,
    });

    await host.sync(makeCodeState());

    expect(onFallbackRequired).toHaveBeenCalledWith('load-error', expect.any(Error));
    expect(fake.warnings).toHaveLength(1);
    expect(fake.monaco.editors).toHaveLength(0);
    host.dispose();
  });

  it('aborts stale async mount if disposed or switched to fallback mid-load', async () => {
    const fake = createFakeMonacoHostPorts();
    const deferred = fake.monaco.deferLoad();
    const host = createMonacoHostController('code', fake.ports, {
      onValueChange: vi.fn(),
      onFallbackRequired: vi.fn(),
    });

    const mountPromise = host.sync(makeCodeState());
    await host.sync(makeCodeState({ fallback: true }));
    deferred.resolve();
    await mountPromise;

    expect(fake.monaco.editors).toHaveLength(0);

    const deferred2 = fake.monaco.deferLoad();
    const mount2 = host.sync(makeCodeState({ fallback: false }));
    host.dispose();
    deferred2.resolve();
    await mount2;

    expect(fake.monaco.editors).toHaveLength(0);
  });

  it('reconciles latest state updates that arrive while Monaco load is in flight', async () => {
    const fake = createFakeMonacoHostPorts();
    const deferred = fake.monaco.deferLoad();
    const host = createMonacoHostController('code', fake.ports, {
      onValueChange: vi.fn(),
      onFallbackRequired: vi.fn(),
    });

    const p1 = host.sync(makeCodeState({ value: 'first', language: 'plaintext' }));
    const p2 = host.sync(makeCodeState({ value: 'second', language: 'yaml' }));
    expect(p1).toBe(p2);

    deferred.resolve();
    await p1;

    expect(fake.monaco.lastEditor?.getValue()).toBe('second');
    expect(fake.monaco.lastEditor?.getModel()?.language).toBe('yaml');
    host.dispose();
  });

  it('retains models across tab switches, syncs Plain Text edits via pushEditOperations, and detaches before dispose (ADR-0008)', async () => {
    const fake = createFakeMonacoHostPorts();
    const container = {} as HTMLElement;
    const host = createMonacoHostController('code', fake.ports, {
      onValueChange: vi.fn(),
      onFallbackRequired: vi.fn(),
    });

    await host.sync(makeCodeState({ container, tabId: 'tab-a', value: 'alpha' }));
    const modelA = fake.monaco.getModelByUri('inmemory://tab/tab-a/input');
    expect(modelA).toBeDefined();

    fake.monaco.lastEditor?.setSimulatedViewState({ cursorState: [{ lineNumber: 3 }] });

    // Switch to tab-b -> saves tab-a view state, detaches modelA without disposing it
    await host.sync(makeCodeState({ container, tabId: 'tab-b', value: 'beta' }));
    expect(modelA?.disposed).toBe(false);
    expect(fake.monaco.editors).toHaveLength(1);
    expect(fake.tabState.getViewState('tab-a', 'editorViewState')).toEqual({
      cursorState: [{ lineNumber: 3 }],
    });

    // Switch back to tab-a with Plain Text edit -> uses pushEditOperations and restores view state
    await host.sync(
      makeCodeState({ container, tabId: 'tab-a', value: 'alpha edited in plain text' }),
    );
    expect(modelA?.pushEditOperationsCount).toBe(1);
    expect(fake.monaco.lastEditor?.restoredViewStates.at(-1)).toEqual({
      cursorState: [{ lineNumber: 3 }],
    });

    // Dispose host -> detaches retained model before disposing editor
    host.dispose();
    expect(fake.monaco.lastEditor?.detachedBeforeDispose).toBe(true);
    expect(modelA?.disposed).toBe(false);
  });

  it('never retains or registers active view-state capture for readOnly or null-tabId editors', async () => {
    const fake = createFakeMonacoHostPorts();
    const inputHost = createMonacoHostController('code', fake.ports, {
      onValueChange: vi.fn(),
      onFallbackRequired: vi.fn(),
    });
    const outputHost = createMonacoHostController('code', fake.ports, {
      onValueChange: vi.fn(),
      onFallbackRequired: vi.fn(),
    });

    await inputHost.sync(makeCodeState({ tabId: 'tab-1', modelSlot: 'input', readOnly: false }));
    fake.monaco.editors[0].setSimulatedViewState({ scrollTop: 120 });

    // Read-only output pane must NOT overwrite inputHost's active capture registration
    await outputHost.sync(makeCodeState({ tabId: 'tab-1', modelSlot: 'output', readOnly: true }));

    expect(fake.tabState.captureActiveViewState()).toEqual({
      editorViewState: { scrollTop: 120 },
    });
    expect(fake.tabState.getTextModel('tab-1', 'output')).toBeUndefined();

    const ephemeralOutputModel = fake.monaco.editors[1].getModel();
    outputHost.dispose();
    expect(ephemeralOutputModel?.disposed).toBe(true);

    inputHost.dispose();
  });

  it('handles resize layout, font remeasurement, and cancels pending font callbacks on unmount', async () => {
    const fake = createFakeMonacoHostPorts();
    const container = {} as HTMLElement;
    const host = createMonacoHostController('code', fake.ports, {
      onValueChange: vi.fn(),
      onFallbackRequired: vi.fn(),
    });

    await host.sync(makeCodeState({ container }));
    fake.resize.triggerResize(640, 480);
    expect(fake.monaco.lastEditor?.lastLayout).toEqual({ width: 640, height: 480 });

    // Changing font family triggers immediate remeasure + new font load listener
    await host.sync(
      makeCodeState({ container, font: { family: 'Fira Code', size: 15, letterSpacing: 0.5 } }),
    );
    expect(fake.monaco.remeasureFontsCount).toBe(1);
    fake.fonts.flushAll();
    expect(fake.monaco.remeasureFontsCount).toBe(2);

    // Trigger another font change then dispose before font finishes loading -> cancelled
    await host.sync(
      makeCodeState({
        container,
        font: { family: 'Cascadia Code', size: 15, letterSpacing: 0.5 },
      }),
    );
    expect(fake.monaco.remeasureFontsCount).toBe(3);
    host.dispose();
    fake.fonts.flushAll();
    expect(fake.monaco.remeasureFontsCount).toBe(3);
    expect(fake.resize.activeObserverCount).toBe(0);
  });

  it('supports diff mode: dual retained models, mobile side-by-side gate, aria labels, metrics, navigation, and focus', async () => {
    const fake = createFakeMonacoHostPorts();
    const onOriginalChange = vi.fn();
    const onModifiedChange = vi.fn();
    const onDiffUpdate = vi.fn();

    const host = createMonacoHostController('diff', fake.ports, {
      onOriginalChange,
      onModifiedChange,
      onDiffUpdate,
      onFallbackRequired: vi.fn(),
    });

    await host.sync(makeDiffState({ isMobile: true, renderSideBySide: true }));
    const diffEditor = fake.monaco.lastDiffEditor!;

    expect(diffEditor.lastOptions?.['renderSideBySide']).toBe(false);
    expect(diffEditor.getOriginalEditor().lastOptions?.['ariaLabel']).toBe('Original text');
    expect(diffEditor.getModifiedEditor().lastOptions?.['ariaLabel']).toBe('Modified text');

    const origModel = fake.monaco.getModelByUri('inmemory://tab/diff-1/original')!;
    const modModel = fake.monaco.getModelByUri('inmemory://tab/diff-1/modified')!;
    origModel.simulateUserEdit('left updated');
    modModel.simulateUserEdit('right updated');
    expect(onOriginalChange).toHaveBeenCalledWith('left updated');
    expect(onModifiedChange).toHaveBeenCalledWith('right updated');

    diffEditor.emitDiffUpdate([
      {
        originalStartLineNumber: 1,
        originalEndLineNumber: 2,
        modifiedStartLineNumber: 1,
        modifiedEndLineNumber: 3,
        charChanges: undefined,
      },
    ]);
    expect(onDiffUpdate).toHaveBeenLastCalledWith(
      expect.any(Array),
      expect.objectContaining({ changesCount: 1 }),
    );

    host.goToDiff('next');
    host.goToDiff('previous');
    expect(diffEditor.goToDiffCalls).toEqual(['next', 'previous']);

    expect(host.focus()).toBe(true);
    expect(diffEditor.getModifiedEditor().focusCount).toBe(2); // focus + scheduleFrame retry
    expect(host.getDiffEditor()).toBe(diffEditor);

    host.dispose();
    expect(diffEditor.detachedBeforeDispose).toBe(true);
    expect(origModel.disposed).toBe(false);
    expect(modModel.disposed).toBe(false);
    expect(host.getDiffEditor()).toBeNull();
  });
});
