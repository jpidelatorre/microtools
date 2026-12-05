import 'fake-indexeddb/auto';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import { PinnedToolsService } from '../pinned-tools.service';
import { StorageService } from '../storage.service';
import { ToolRegistryService } from '../tool-registry.service';
import { WorkspaceSessionService } from '../workspace/workspace-session.service';
import { ActionCatalogService } from './action-catalog.service';
import { CommandPaletteService } from './command-palette.service';
import { HotkeyRegistryService } from './hotkey-registry.service';

describe('CommandPaletteService', () => {
  let service: CommandPaletteService;
  let toolRegistry: ToolRegistryService;
  let actionCatalog: ActionCatalogService;
  let hotkeys: HotkeyRegistryService;
  let pinnedTools: PinnedToolsService;
  let storage: StorageService;
  let session: WorkspaceSessionService;

  const dataTool: MicrotoolDefinition = {
    id: 'text-data-studio',
    name: 'Data Format Studio',
    description: 'Format converter',
    icon: '🔄',
    category: 'text',
    tags: ['json', 'xml', 'yaml'],
    inputs: [],
    outputs: [],
    execute: async () => ({ output: '', isValid: true }),
  };

  const diffTool: MicrotoolDefinition = {
    id: 'diff-studio',
    name: 'Diff Studio',
    description: 'Side by side diffing',
    icon: '📊',
    category: 'text',
    tags: ['diff', 'compare'],
    inputs: [],
    outputs: [],
    execute: async () => ({ output: '', isValid: true }),
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        ToolRegistryService,
        ActionCatalogService,
        HotkeyRegistryService,
        PinnedToolsService,
        StorageService,
        WorkspaceSessionService,
        CommandPaletteService,
      ],
    });
    toolRegistry = TestBed.inject(ToolRegistryService);
    actionCatalog = TestBed.inject(ActionCatalogService);
    hotkeys = TestBed.inject(HotkeyRegistryService);
    pinnedTools = TestBed.inject(PinnedToolsService);
    storage = TestBed.inject(StorageService);
    session = TestBed.inject(WorkspaceSessionService);
    service = TestBed.inject(CommandPaletteService);

    hotkeys.resetAllKeybindings();
    toolRegistry.registerTool(dataTool);
    toolRegistry.registerTool(diffTool);
    actionCatalog.registerCommands([
      {
        id: 'workbench.action.toggleSidebar',
        title: 'Toggle Primary Side Bar',
        category: 'View',
        defaultHotkey: 'ctrl+b',
        scope: 'global',
        handler: vi.fn(),
      },
      {
        id: 'workbench.action.openSettings',
        title: 'Open Settings',
        category: 'Settings',
        defaultHotkey: 'Mod+,',
        scope: 'global',
        handler: vi.fn(),
      },
      {
        id: 'workbench.action.disabled',
        title: 'Disabled Action',
        category: 'View',
        scope: 'global',
        isEnabled: () => false,
        handler: vi.fn(),
      },
    ]);
  });

  it('should initialize closed with empty query and reset state on close', () => {
    expect(service.isOpen()).toBe(false);
    expect(service.initialQuery()).toBe('');
    expect(service.query()).toBe('');
    expect(service.selectedIndex()).toBe(0);

    service.open('test');
    expect(service.isOpen()).toBe(true);
    expect(service.initialQuery()).toBe('test');
    expect(service.query()).toBe('test');

    service.close();
    expect(service.isOpen()).toBe(false);
    expect(service.initialQuery()).toBe('');
    expect(service.query()).toBe('');
    expect(service.selectedIndex()).toBe(0);
  });

  it('should open in commands and shortcuts modes and toggle', () => {
    service.openCommands();
    expect(service.isOpen()).toBe(true);
    expect(service.mode()).toBe('commands');

    service.openShortcuts();
    expect(service.isOpen()).toBe(true);
    expect(service.mode()).toBe('shortcuts');

    service.toggle();
    expect(service.isOpen()).toBe(false);
    service.toggle('diff');
    expect(service.isOpen()).toBe(true);
    expect(service.query()).toBe('diff');
  });

  it('should group Pinned / Favorites, Recent History (top 5), and All Tools on empty query, then flatten on fuzzy search', async () => {
    await storage.clearTabStates();
    pinnedTools.togglePin('diff-studio');
    for (let i = 0; i < 7; i++) {
      await storage.saveTabState({
        tabId: `tab-${i + 1}`,
        toolId: 'text-data-studio',
        title: 'Data Format Studio',
        values: { sourceText: `entry-${i + 1}` },
        inRecent: true,
      });
    }

    service.open();
    const items = service.filteredItems();
    const headers = items.map((i) => i.groupLabel).filter(Boolean);
    expect(headers).toEqual(['Pinned / Favorites', 'Recent History', 'All Tools']);
    expect(items.length).toBe(8);
    expect(items[1].type).toBe('history');
    expect(items[1].subtitle).toContain('entry-');

    service.setQuery('diff');
    const filtered = service.filteredItems();
    expect(filtered.length).toBe(1);
    expect(filtered[0].id).toBe('diff-studio');
    expect(filtered[0].isPinned).toBe(true);
    expect(filtered[0].groupLabel).toBeUndefined();
  });

  it('should resolve normalized hotkeys from ActionCatalogService in commands and shortcuts modes', () => {
    vi.spyOn(hotkeys, 'isMac').mockReturnValue(false);

    service.openCommands();
    const commands = service.filteredItems();
    expect(commands.map((c) => c.id)).toEqual([
      'workbench.action.toggleSidebar',
      'workbench.action.openSettings',
    ]);
    expect(commands[0].hotkey).toBe('Mod+B');

    hotkeys.setCustomKeybinding('workbench.action.toggleSidebar', 'ctrl+shift+b');
    expect(service.filteredItems()[0].hotkey).toBe('Mod+Shift+B');

    service.openShortcuts();
    const shortcuts = service.filteredItems();
    expect(shortcuts.length).toBe(2);
    expect(shortcuts[0].hotkey).toBe('Mod+Shift+B');
    expect(shortcuts[1].hotkey).toBe('Mod+,');
  });

  it('should wrap selection on moveSelection and dispatch tool/command selection on selectCurrent', () => {
    const selectToolSpy = vi.spyOn(session, 'selectTool');
    const execSpy = vi.spyOn(actionCatalog, 'executeCommand');

    service.open();
    expect(service.selectedIndex()).toBe(0);

    service.moveSelection(-1);
    expect(service.selectedIndex()).toBe(1);

    service.selectCurrent();
    expect(selectToolSpy).toHaveBeenCalledWith('diff-studio');
    expect(service.isOpen()).toBe(false);

    service.open('>toggle');
    service.selectCurrent();
    expect(execSpy).toHaveBeenCalledWith('workbench.action.toggleSidebar');
    expect(service.isOpen()).toBe(false);
  });
});
