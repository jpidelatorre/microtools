import 'fake-indexeddb/auto';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import { ToolExecutionService } from '../execution/tool-execution.service';
import { MicroUrlService } from '../micro-url.service';
import { StorageService } from '../storage.service';
import { ToolRegistryService } from '../tool-registry.service';
import { TabStateRegistryService } from './tab-state-registry.service';
import { WorkspaceTabService } from './workspace-tab.service';
import { WorkspaceSessionService } from './workspace-session.service';

describe('WorkspaceSessionService', () => {
  let service: WorkspaceSessionService;
  let tabs: WorkspaceTabService;
  let tabState: TabStateRegistryService;
  let registry: ToolRegistryService;
  let execution: ToolExecutionService;
  let microUrl: MicroUrlService;
  let storage: StorageService;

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
      { id: 'originalText', label: 'Original', type: 'code', role: 'primary', defaultValue: 'orig' },
      { id: 'modifiedText', label: 'Modified', type: 'code', role: 'secondary', defaultValue: 'mod' },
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
        WorkspaceTabService,
        TabStateRegistryService,
        ToolRegistryService,
        ToolExecutionService,
        MicroUrlService,
        StorageService,
        WorkspaceSessionService,
      ],
    });
    tabs = TestBed.inject(WorkspaceTabService);
    tabState = TestBed.inject(TabStateRegistryService);
    registry = TestBed.inject(ToolRegistryService);
    execution = TestBed.inject(ToolExecutionService);
    microUrl = TestBed.inject(MicroUrlService);
    storage = TestBed.inject(StorageService);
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
    expect(tabs.pinnedTabs().length).toBe(1);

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

  it('should restore from Micro-URL hash with legacy input mapping on startup', () => {
    const shareUrl = microUrl.createShareUrl({
      toolId: 'text-data-studio',
      inputs: { input: '{"from":"legacy-url"}', targetFormat: 'yaml' },
    });
    const hash = shareUrl.substring(shareUrl.indexOf('#'));

    service.restoreOnStartup(hash);

    expect(service.activeTool()?.id).toBe('text-data-studio');
    expect(execution.values()['sourceText']).toBe('{"from":"legacy-url"}');
    expect(execution.values()['targetFormat']).toBe('yaml');
  });

  it('should restore from localStorage session when no hash is provided, or fall back to default tool', () => {
    service.restoreOnStartup(undefined, 'diff-studio');
    expect(service.activeTool()?.id).toBe('diff-studio');

    // Now prepare a saved session with data studio active
    localStorage.setItem(
      'microtools:session',
      JSON.stringify({
        tabs: [{ id: 'saved-1', toolId: 'text-data-studio', title: 'Data Format Studio', icon: '📄', isPinned: false }],
        activeTabId: 'saved-1',
      })
    );
    tabs.closeAllTabs();

    service.restoreOnStartup(undefined, 'diff-studio');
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

  it('should debounce history recording by 500ms and skip empty primary/secondary inputs', () => {
    vi.useFakeTimers();
    const saveHistorySpy = vi.spyOn(storage, 'saveToolHistory').mockResolvedValue(undefined);

    service.selectTool('text-data-studio');
    vi.advanceTimersByTime(500);
    expect(saveHistorySpy).toHaveBeenCalledTimes(1);
    expect(saveHistorySpy).toHaveBeenCalledWith({
      toolId: 'text-data-studio',
      inputs: { sourceText: '{"a":1}', targetFormat: 'json' },
    });

    // Clearing primary inputs should NOT record history
    execution.clearPrimaryInputs();
    vi.advanceTimersByTime(500);
    expect(saveHistorySpy).toHaveBeenCalledTimes(1);
  });

  it('should open a new Workspace Tab with forceNew: true without overwriting unsaved edits in existing tabs', () => {
    service.selectTool('text-data-studio');
    const firstTabId = service.activeTabId()!;
    execution.setValue('sourceText', '{"unsaved":true}');

    service.selectTool('text-data-studio', { sourceText: '{"from":"history"}' }, { forceNew: true });
    const secondTabId = service.activeTabId()!;

    expect(secondTabId).not.toBe(firstTabId);
    expect(service.openTabs().length).toBe(2);
    expect(execution.values()['sourceText']).toBe('{"from":"history"}');

    service.activateTab(firstTabId);
    expect(execution.values()['sourceText']).toBe('{"unsaved":true}');
  });
});
