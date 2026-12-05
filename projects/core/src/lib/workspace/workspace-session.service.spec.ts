import 'fake-indexeddb/auto';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import { AuxiliaryPanelService } from '../auxiliary/auxiliary-panel.service';
import { ToolExecutionService } from '../execution/tool-execution.service';
import { MicroUrlService } from '../micro-url.service';
import { StorageService } from '../storage.service';
import { ToolRegistryService } from '../tool-registry.service';
import { TabStateRegistryService } from './tab-state-registry.service';
import { WorkspaceSessionService } from './workspace-session.service';

describe('WorkspaceSessionService', () => {
  let service: WorkspaceSessionService;
  let tabState: TabStateRegistryService;
  let registry: ToolRegistryService;
  let execution: ToolExecutionService;
  let microUrl: MicroUrlService;
  let storage: StorageService;
  let auxiliary: AuxiliaryPanelService;

  const dataTool: MicrotoolDefinition = {
    id: 'text-data-studio',
    name: 'Data Format Studio',
    category: 'text',
    description: 'Data studio',
    icon: 'file-code',
    tags: [],
    workspaceType: 'dual-editor',
    inputs: [
      { id: 'sourceText', label: 'Source', type: 'code', role: 'primary', defaultValue: '{"a":1}' },
      { id: 'targetFormat', label: 'Target', type: 'select', role: 'option', defaultValue: 'json' },
    ],
    outputs: [{ id: 'output', label: 'Output', type: 'code' }],
    execute: (inputs: Record<string, unknown>) => ({
      output: String(inputs['sourceText'] ?? ''),
      isValid: true,
    }),
  };

  const diffTool: MicrotoolDefinition = {
    id: 'diff-studio',
    name: 'Diff Studio',
    category: 'text',
    description: 'Diff studio',
    icon: 'git-compare',
    tags: [],
    workspaceType: 'diff-editor',
    inputs: [
      {
        id: 'originalText',
        label: 'Original',
        type: 'code',
        role: 'primary',
        defaultValue: 'orig',
      },
      {
        id: 'modifiedText',
        label: 'Modified',
        type: 'code',
        role: 'secondary',
        defaultValue: 'mod',
      },
    ],
    outputs: [{ id: 'summary', label: 'Summary', type: 'text' }],
    execute: (inputs: Record<string, unknown>) => ({
      output: `${inputs['originalText']}->${inputs['modifiedText']}`,
      isValid: true,
    }),
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        TabStateRegistryService,
        ToolRegistryService,
        ToolExecutionService,
        MicroUrlService,
        StorageService,
        WorkspaceSessionService,
      ],
    });
    tabState = TestBed.inject(TabStateRegistryService);
    registry = TestBed.inject(ToolRegistryService);
    execution = TestBed.inject(ToolExecutionService);
    microUrl = TestBed.inject(MicroUrlService);
    storage = TestBed.inject(StorageService);
    auxiliary = TestBed.inject(AuxiliaryPanelService);
    service = TestBed.inject(WorkspaceSessionService);

    registry.registerTool(dataTool);
    registry.registerTool(diffTool);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('should select a tool, load initialValues, and persist session', () => {
    service.selectTool('text-data-studio', { sourceText: '{"custom":true}' });

    expect(service.activeTool()?.id).toBe('text-data-studio');
    expect(service.activeSystemView()).toBeNull();
    expect(execution.values()).toEqual({ sourceText: '{"custom":true}', targetFormat: 'json' });
    expect(execution.result().output).toBe('{"custom":true}');

    const raw = localStorage.getItem('microtools:session');
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw!);
    expect(parsed.tabs.length).toBe(1);
    expect(parsed.activeTabId).toBe(service.activeTabId());
  });

  it('should preserve and restore isolated state when switching tabs via activateTab', () => {
    service.selectTool('text-data-studio');
    const dataTabId = service.activeTabId()!;
    execution.setValue('sourceText', '{"tab":"data"}');

    service.selectTool('diff-studio');
    const diffTabId = service.activeTabId()!;
    execution.setValue('originalText', 'left-diff');

    service.activateTab(dataTabId);
    expect(service.activeTool()?.id).toBe('text-data-studio');
    expect(execution.values()['sourceText']).toBe('{"tab":"data"}');

    service.activateTab(diffTabId);
    expect(service.activeTool()?.id).toBe('diff-studio');
    expect(execution.values()['originalText']).toBe('left-diff');
  });

  it('should open system view tabs and clear active execution tool', () => {
    service.selectTool('text-data-studio');
    execution.setValue('sourceText', 'keep-me');

    service.openSystemView('settings');
    expect(service.activeTool()).toBeNull();
    expect(service.activeSystemView()).toBe('settings');
    expect(service.activeTab()?.title).toBe('Settings');
    expect(service.activeTab()?.icon).toBe('⚙️');
    expect(execution.activeTool()).toBeNull();

    service.openSystemView('shortcuts');
    expect(service.activeSystemView()).toBe('shortcuts');
    expect(service.activeTab()?.icon).toBe('⌨️');

    service.openSystemView('docs');
    expect(service.activeSystemView()).toBe('docs');
    expect(service.activeTab()?.icon).toBe('📖');

    service.openSystemView('about');
    expect(service.activeSystemView()).toBe('about');
    expect(service.activeTab()?.icon).toBe('⚡');

    // Return to tool tab and ensure state was preserved
    const dataTab = service.openTabs().find((t) => t.toolId === 'text-data-studio')!;
    service.activateTab(dataTab.id);
    expect(execution.values()['sourceText']).toBe('keep-me');
  });

  it('should duplicate a tab with isolated state and support closing tabs', () => {
    service.selectTool('diff-studio');
    const tab1 = service.activeTabId()!;
    execution.setValue('originalText', 'v1');

    service.duplicateTab(tab1);
    const tab2 = service.activeTabId()!;
    expect(tab2).not.toBe(tab1);
    expect(execution.values()['originalText']).toBe('v1');

    execution.setValue('originalText', 'v2');
    service.activateTab(tab1);
    expect(execution.values()['originalText']).toBe('v1');

    service.togglePinTab(tab1);
    expect(service.openTabs().filter((t) => t.isPinned).length).toBe(1);

    service.closeAllTabs();
    expect(service.openTabs().length).toBe(1);
    expect(service.activeTabId()).toBe(tab1);

    service.closeTab(tab1);
    expect(service.openTabs().length).toBe(0);
    expect(execution.activeTool()).toBeNull();
    expect(tabState.getTabState(tab1)).toBeUndefined();
  });

  it('should support closeOtherTabs and closeTabsToRight while clearing closed tab states', () => {
    service.selectTool('text-data-studio');
    const t1 = service.activeTabId()!;
    service.selectTool('diff-studio');
    const t2 = service.activeTabId()!;
    service.openSystemView('about');
    const t3 = service.activeTabId()!;

    service.closeTabsToRight(t2);
    expect(service.openTabs().map((t) => t.id)).toEqual([t1, t2]);
    expect(tabState.getTabState(t3)).toBeUndefined();

    service.closeOtherTabs(t2);
    expect(service.openTabs().map((t) => t.id)).toEqual([t2]);
    expect(tabState.getTabState(t1)).toBeUndefined();
    expect(service.activeTool()?.id).toBe('diff-studio');
  });

  it('should restore from Micro-URL hash with legacy input mapping on startup', async () => {
    const shareUrl = microUrl.createShareUrl({
      toolId: 'text-data-studio',
      inputs: { input: '{"from":"legacy-url"}', targetFormat: 'yaml' },
    });
    const hash = shareUrl.substring(shareUrl.indexOf('#'));

    await service.restoreOnStartup(hash);

    expect(service.activeTool()?.id).toBe('text-data-studio');
    expect(execution.values()['sourceText']).toBe('{"from":"legacy-url"}');
    expect(execution.values()['targetFormat']).toBe('yaml');
  });

  it('should restore from localStorage session when no hash is provided, or fall back to default tool', async () => {
    await service.restoreOnStartup(undefined, 'diff-studio');
    expect(service.activeTool()?.id).toBe('diff-studio');

    // Now prepare a saved session with data studio active
    service.closeAllTabs();
    localStorage.setItem(
      'microtools:session',
      JSON.stringify({
        tabs: [
          {
            id: 'saved-1',
            toolId: 'text-data-studio',
            title: 'Data Format Studio',
            icon: 'file-code',
            isPinned: false,
          },
        ],
        activeTabId: 'saved-1',
      }),
    );

    await service.restoreOnStartup(undefined, 'diff-studio');
    expect(service.activeTabId()).toBe('saved-1');
    expect(service.activeTool()?.id).toBe('text-data-studio');
  });

  it('should share active tool state to clipboard and toggle shareCopied for 2000ms', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    expect(await service.shareActiveToolState()).toBe(false);

    service.selectTool('text-data-studio', { sourceText: '{"share":1}' });
    const ok = await service.shareActiveToolState();

    expect(ok).toBe(true);
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toContain('#/tool/text-data-studio?s=');
    expect(service.shareCopied()).toBe(true);

    vi.advanceTimersByTime(2000);
    expect(service.shareCopied()).toBe(false);
  });

  it('should debounce tab-backed Recent recording and mark inRecent false when primary/secondary inputs are cleared', async () => {
    await storage.clearTabStates();
    vi.useFakeTimers();

    service.selectTool('text-data-studio');
    const tabId = service.activeTabId()!;
    vi.advanceTimersByTime(350);

    await vi.waitFor(() => {
      expect(storage.recentHistory().length).toBe(1);
      expect(storage.recentHistory()[0].tabId).toBe(tabId);
      expect(storage.recentHistory()[0].inRecent).toBe(true);
    });

    // Updating input updates the same tabId entry in place
    execution.setValue('sourceText', '{"updated":2}');
    vi.advanceTimersByTime(350);
    await vi.waitFor(() => {
      expect(storage.recentHistory().length).toBe(1);
      expect(storage.recentHistory()[0].values['sourceText']).toBe('{"updated":2}');
    });

    // Clearing primary inputs removes the tab from Recent (inRecent: false)
    execution.clearPrimaryInputs();
    vi.advanceTimersByTime(350);
    await vi.waitFor(async () => {
      expect(storage.recentHistory().length).toBe(0);
      expect((await storage.getTabState(tabId))?.inRecent).toBe(false);
    });
  });

  it('should open a new Workspace Tab with forceNew: true without overwriting unsaved edits in existing tabs', () => {
    service.selectTool('text-data-studio');
    const firstTabId = service.activeTabId()!;
    execution.setValue('sourceText', '{"unsaved":true}');

    service.selectTool(
      'text-data-studio',
      { sourceText: '{"from":"history"}' },
      { forceNew: true },
    );
    const secondTabId = service.activeTabId()!;

    expect(secondTabId).not.toBe(firstTabId);
    expect(service.openTabs().length).toBe(2);
    expect(execution.values()['sourceText']).toBe('{"from":"history"}');

    service.activateTab(firstTabId);
    expect(execution.values()['sourceText']).toBe('{"unsaved":true}');
  });

  it('should persist tabStates across close when inRecent is true, and delete empty closed tabs', async () => {
    await storage.clearTabStates();
    vi.useFakeTimers();

    service.selectTool('text-data-studio');
    const tabId = service.activeTabId()!;
    execution.setValue('sourceText', '{"persisted":true}');

    vi.advanceTimersByTime(350);
    await vi.waitFor(async () => {
      const saved = await storage.getTabState(tabId);
      expect(saved?.values['sourceText']).toBe('{"persisted":true}');
      expect(saved?.inRecent).toBe(true);
    });

    // Closing a non-empty tab keeps it in tabStates and Recent
    service.closeTab(tabId);
    await vi.waitFor(async () => {
      const afterClose = await storage.getTabState(tabId);
      expect(afterClose?.values['sourceText']).toBe('{"persisted":true}');
      expect(storage.recentHistory().some((e) => e.tabId === tabId)).toBe(true);
    });

    // Closing an empty tab deletes it from tabStates
    service.selectTool('diff-studio');
    const emptyTabId = service.activeTabId()!;
    execution.clearPrimaryInputs();
    vi.advanceTimersByTime(350);
    await vi.waitFor(async () => {
      expect((await storage.getTabState(emptyTabId))?.inRecent).toBe(false);
    });

    service.closeTab(emptyTabId);
    await vi.waitFor(async () => {
      expect(await storage.getTabState(emptyTabId)).toBeUndefined();
    });
  });

  it('should give duplicated tabs a new tabId and independent Recent entry', async () => {
    await storage.clearTabStates();
    vi.useFakeTimers();

    service.selectTool('text-data-studio', { sourceText: '{"orig":1}' });
    const origId = service.activeTabId()!;
    vi.advanceTimersByTime(350);
    await vi.waitFor(() => {
      expect(storage.recentHistory().length).toBe(1);
    });

    // Duplicate non-empty tab -> recorded immediately with new tabId
    service.duplicateTab(origId);
    const dupId = service.activeTabId()!;
    expect(dupId).not.toBe(origId);
    await vi.waitFor(() => {
      expect(storage.recentHistory().length).toBe(2);
      expect(storage.recentHistory().some((e) => e.tabId === dupId)).toBe(true);
    });

    // Duplicate empty tab -> not in Recent until edited
    service.selectTool('text-data-studio', { sourceText: '' });
    const emptyId = service.activeTabId()!;
    vi.advanceTimersByTime(350);
    service.duplicateTab(emptyId);
    const emptyDupId = service.activeTabId()!;
    await vi.waitFor(() => {
      expect(storage.recentHistory().some((e) => e.tabId === emptyDupId)).toBe(false);
    });

    execution.setValue('sourceText', '{"editedDup":true}');
    vi.advanceTimersByTime(350);
    await vi.waitFor(() => {
      expect(storage.recentHistory().some((e) => e.tabId === emptyDupId)).toBe(true);
    });
  });

  it('should clear Recent without closing open tabs, keep them persisted for reload, and re-enter Recent only on edit', async () => {
    await storage.clearTabStates();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    service.selectTool('text-data-studio', { sourceText: '{"keep":1}' });
    const openId = service.activeTabId()!;
    vi.advanceTimersByTime(600);
    await vi.waitFor(() => {
      expect(storage.recentHistory().length).toBe(1);
    });

    await service.clearRecentHistory();
    expect(storage.recentHistory().length).toBe(0);
    expect(service.openTabs().some((t) => t.id === openId)).toBe(true);

    // State remains persisted in IndexedDB for reload
    const persisted = await storage.getTabState(openId);
    expect(persisted?.values['sourceText']).toBe('{"keep":1}');
    expect(persisted?.inRecent).toBe(false);

    // Switching tabs does not re-add to Recent
    service.selectTool('diff-studio', { originalText: '' });
    service.activateTab(openId);
    vi.advanceTimersByTime(600);
    await Promise.resolve();
    expect(storage.recentHistory().some((e) => e.tabId === openId)).toBe(false);

    // Editing the tab re-adds it to Recent
    execution.setValue('sourceText', '{"keep":2}');
    vi.advanceTimersByTime(600);
    await vi.waitFor(() => {
      expect(storage.recentHistory().some((e) => e.tabId === openId)).toBe(true);
    });
  });

  it('should activate open tab or reopen closed tab with same tabId when openRecentEntry is called', async () => {
    await storage.clearTabStates();
    vi.useFakeTimers();

    service.selectTool('text-data-studio', { sourceText: '{"tab":"one"}' });
    const tab1 = service.activeTabId()!;
    vi.advanceTimersByTime(350);
    await vi.waitFor(() => {
      expect(storage.recentHistory().length).toBe(1);
    });

    service.selectTool('diff-studio', { originalText: 'alpha', modifiedText: 'beta' });
    const tab2 = service.activeTabId()!;
    vi.advanceTimersByTime(350);
    await vi.waitFor(() => {
      expect(storage.recentHistory().length).toBe(2);
    });

    // Clicking Recent entry for still-open tab1 activates it without opening a duplicate
    const entry1 = storage.recentHistory().find((e) => e.tabId === tab1)!;
    service.openRecentEntry(entry1);
    expect(service.activeTabId()).toBe(tab1);
    expect(service.openTabs().length).toBe(2);

    // Close tab1, then click its Recent entry -> reopens with exact same tabId and saved state
    service.closeTab(tab1);
    expect(service.openTabs().some((t) => t.id === tab1)).toBe(false);
    expect(service.activeTabId()).toBe(tab2);

    service.openRecentEntry(entry1);
    expect(service.activeTabId()).toBe(tab1);
    expect(service.openTabs().some((t) => t.id === tab1)).toBe(true);
    expect(execution.values()['sourceText']).toBe('{"tab":"one"}');
  });

  it('should hydrate TabStateRegistryService from IndexedDB before loading active tab on restoreOnStartup', async () => {
    await storage.clearTabStates();
    await storage.saveTabState({
      tabId: 'reloaded-1',
      toolId: 'text-data-studio',
      values: { sourceText: '{"hydrated":"before-load"}', targetFormat: 'yaml' },
    });

    localStorage.setItem(
      'microtools:session',
      JSON.stringify({
        tabs: [
          {
            id: 'reloaded-1',
            toolId: 'text-data-studio',
            title: 'Data Format Studio',
            icon: 'file-code',
            isPinned: false,
          },
        ],
        activeTabId: 'reloaded-1',
      }),
    );

    const loadSpy = vi.spyOn(execution, 'loadTool');
    await service.restoreOnStartup();

    expect(loadSpy).toHaveBeenCalledTimes(1);
    expect(loadSpy.mock.calls[0][1]).toEqual({
      sourceText: '{"hydrated":"before-load"}',
      targetFormat: 'yaml',
    });
    expect(execution.values()['sourceText']).toBe('{"hydrated":"before-load"}');
    expect(execution.result().output).toBe('{"hydrated":"before-load"}');
  });

  it('should log an Auxiliary Panel warning when a tab payload exceeds 2 MB', async () => {
    await storage.clearTabStates();
    vi.useFakeTimers();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    service.selectTool('text-data-studio');
    execution.setValue('sourceText', 'a'.repeat(2 * 1024 * 1024 + 512));

    vi.advanceTimersByTime(500);
    await vi.waitFor(() => {
      const warnings = auxiliary.outputLogs().filter((l) => l.status === 'warning');
      expect(warnings.length).toBeGreaterThanOrEqual(1);
      expect(warnings[0].details).toContain('2 MB');
    });

    warnSpy.mockRestore();
  });

  it('should log an Auxiliary Panel warning when generated Micro-URL exceeds 8 KB', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    // Generate high-entropy incompressible string so compressed URL > 8 KB
    let seed = 0x12345678;
    let randomChars = '';
    for (let i = 0; i < 20000; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      randomChars += String.fromCharCode(33 + (seed % 90));
    }

    service.selectTool('text-data-studio', { sourceText: randomChars });
    const ok = await service.shareActiveToolState();

    expect(ok).toBe(true);
    expect(writeText.mock.calls[0][0].length).toBeGreaterThan(8192);
    const warnings = auxiliary.outputLogs().filter((l) => l.status === 'warning');
    expect(warnings.length).toBe(1);
    expect(warnings[0].details).toContain('8 KB');

    warnSpy.mockRestore();
  });

  it('should log an Auxiliary Panel warning when an incoming Micro-URL hash fails to decompress on startup', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await service.restoreOnStartup('#/tool/text-data-studio?s=corrupted!!!payload', 'diff-studio');

    const warnings = auxiliary.outputLogs().filter((l) => l.status === 'warning');
    expect(warnings.length).toBe(1);
    expect(warnings[0].details).toContain('Micro-URL');
    expect(service.activeTool()?.id).toBe('diff-studio');

    warnSpy.mockRestore();
  });

  it('isolates activeEditorMode per Workspace Tab, copies on duplicateTab, and clears on closeTab', () => {
    service.selectTool('text-data-studio');
    const tab1 = service.activeTabId()!;
    expect(service.activeEditorMode()).toBe('monaco');

    service.setActiveEditorMode('plain');
    expect(service.activeEditorMode()).toBe('plain');

    service.selectTool('diff-studio');
    const tab2 = service.activeTabId()!;
    expect(tab2).not.toBe(tab1);
    expect(service.activeEditorMode()).toBe('monaco');

    service.activateTab(tab1);
    expect(service.activeEditorMode()).toBe('plain');

    service.duplicateTab(tab1);
    const dupTab = service.activeTabId()!;
    expect(dupTab).not.toBe(tab1);
    expect(service.activeEditorMode()).toBe('plain');

    service.closeTab(dupTab);
    expect(tabState.getTabState(dupTab)).toBeUndefined();
  });

  it('flushes tab state and viewState to IndexedDB immediately on tab switch', async () => {
    await storage.clearTabStates();
    const saveSpy = vi.spyOn(storage, 'saveTabState');
    const mockViewState = { cursorState: [{ position: { lineNumber: 12, column: 3 } }] };
    const unregister = tabState.registerActiveViewStateCapture(() => ({
      editorViewState: mockViewState,
    }));

    service.selectTool('text-data-studio', { sourceText: '{"flush":"switch"}' });
    const tab1 = service.activeTabId()!;
    saveSpy.mockClear();

    service.selectTool('diff-studio');
    expect(saveSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        tabId: tab1,
        editorViewState: mockViewState,
      }),
      expect.any(Set),
    );

    await vi.waitFor(async () => {
      const persisted = await storage.getTabState(tab1);
      expect(persisted?.editorViewState).toEqual(mockViewState);
    });
    unregister();
  });

  it('captures viewState before switching to plain mode and flushes immediately on editorMode toggle', async () => {
    await storage.clearTabStates();
    const saveSpy = vi.spyOn(storage, 'saveTabState');
    const mockViewState = { viewState: { scrollTop: 240 } };
    const unregister = tabState.registerActiveViewStateCapture(() => ({
      editorViewState: mockViewState,
    }));

    service.selectTool('text-data-studio', { sourceText: '{"flush":"mode"}' });
    const tab1 = service.activeTabId()!;
    saveSpy.mockClear();

    service.toggleActiveEditorMode();
    expect(service.activeEditorMode()).toBe('plain');
    expect(saveSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        tabId: tab1,
        editorMode: 'plain',
        editorViewState: mockViewState,
      }),
      expect.any(Set),
    );

    await vi.waitFor(async () => {
      const persisted = await storage.getTabState(tab1);
      expect(persisted?.editorMode).toBe('plain');
      expect(persisted?.editorViewState).toEqual(mockViewState);
    });
    unregister();
  });

  it('flushes active tab state on document visibilitychange to hidden', async () => {
    await storage.clearTabStates();
    const saveSpy = vi.spyOn(storage, 'saveTabState');
    const mockViewState = { cursorState: [{ position: { lineNumber: 5, column: 1 } }] };
    const unregister = tabState.registerActiveViewStateCapture(() => ({
      editorViewState: mockViewState,
    }));

    service.selectTool('text-data-studio', { sourceText: '{"flush":"visibility"}' });
    const tab1 = service.activeTabId()!;
    saveSpy.mockClear();

    Object.defineProperty(document, 'visibilityState', {
      value: 'visible',
      configurable: true,
    });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(saveSpy).not.toHaveBeenCalled();

    Object.defineProperty(document, 'visibilityState', {
      value: 'hidden',
      configurable: true,
    });
    document.dispatchEvent(new Event('visibilitychange'));

    expect(saveSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        tabId: tab1,
        editorViewState: mockViewState,
      }),
      expect.any(Set),
    );
    unregister();
  });

  it('removes a cleared-to-empty tab from Recent when switching tabs before the debounce fires', async () => {
    await storage.clearTabStates();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    service.selectTool('text-data-studio', { sourceText: '{"willBeCleared":true}' });
    const tab1 = service.activeTabId()!;
    vi.advanceTimersByTime(350);
    await vi.waitFor(() => {
      expect(storage.recentHistory().some((e) => e.tabId === tab1)).toBe(true);
    });

    // Clear input to empty and immediately switch to another tab before 300ms debounce fires
    execution.clearPrimaryInputs();
    service.selectTool('diff-studio');

    await vi.waitFor(async () => {
      expect(storage.recentHistory().some((e) => e.tabId === tab1)).toBe(false);
      const persisted = await storage.getTabState(tab1);
      expect(persisted?.inRecent ?? false).toBe(false);
    });
  });

  it('activates an adjacent tab when closing the active tab and keeps active when closing an inactive tab', () => {
    service.selectTool('text-data-studio');
    const t1 = service.activeTabId()!;
    service.selectTool('diff-studio');
    const t2 = service.activeTabId()!;
    service.openSystemView('about');
    const t3 = service.activeTabId()!;

    // Close active last tab -> activates previous (t2)
    service.closeTab(t3);
    expect(service.openTabs().map((t) => t.id)).toEqual([t1, t2]);
    expect(service.activeTabId()).toBe(t2);

    // Close inactive first tab -> t2 stays active
    service.closeTab(t1);
    expect(service.openTabs().map((t) => t.id)).toEqual([t2]);
    expect(service.activeTabId()).toBe(t2);

    // Close final tab -> activeTabId becomes null
    service.closeTab(t2);
    expect(service.openTabs().length).toBe(0);
    expect(service.activeTabId()).toBeNull();
  });

  it('positions pinned tabs at the leading edge and protects them from bulk close operations', () => {
    service.selectTool('text-data-studio');
    const t1 = service.activeTabId()!;
    service.selectTool('diff-studio');
    const t2 = service.activeTabId()!;
    service.openSystemView('about');
    const t3 = service.activeTabId()!;
    service.openSystemView('settings');
    const t4 = service.activeTabId()!;

    // Pin t2 -> moves to index 0
    service.togglePinTab(t2);
    expect(service.openTabs().map((t) => t.id)).toEqual([t2, t1, t3, t4]);
    expect(service.openTabs()[0].isPinned).toBe(true);

    // closeTabsToRight(t1) protects pinned t2 (and t1), closes t3 & t4
    service.closeTabsToRight(t1);
    expect(service.openTabs().map((t) => t.id)).toEqual([t2, t1]);

    // closeOtherTabs(t1) protects pinned t2
    service.openSystemView('docs');
    service.closeOtherTabs(t1);
    expect(service.openTabs().map((t) => t.id)).toEqual([t2, t1]);

    // Unpin t2 -> moves to start of unpinned section (still before t1 since t2 was the only pinned tab)
    service.togglePinTab(t2);
    expect(service.openTabs()[0].isPinned).toBe(false);

    // Re-pin t2, then closeAllTabs() keeps t2
    service.togglePinTab(t2);
    service.closeAllTabs();
    expect(service.openTabs().map((t) => t.id)).toEqual([t2]);
  });

  it('places a duplicated tab directly adjacent with (Copy) suffix and unpinned state', () => {
    service.selectTool('text-data-studio');
    const t1 = service.activeTabId()!;
    service.togglePinTab(t1);
    service.selectTool('diff-studio');
    const t2 = service.activeTabId()!;

    service.duplicateTab(t1);
    const dupId = service.activeTabId()!;
    expect(dupId).not.toBe(t1);
    expect(service.openTabs().map((t) => t.id)).toEqual([t1, dupId, t2]);
    expect(service.activeTab()?.title).toBe('Data Format Studio (Copy)');
    expect(service.activeTab()?.isPinned).toBe(false);
  });
});
