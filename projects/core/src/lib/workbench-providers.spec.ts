import 'fake-indexeddb/auto';
import { ApplicationInitStatus } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import { ActionCatalogService } from './action-catalog/action-catalog.service';
import { CommandPaletteService } from './action-catalog/command-palette.service';
import { MenuService } from './action-catalog/menu.service';
import { AuxiliaryPanelService } from './auxiliary/auxiliary-panel.service';
import { ToolExecutionService } from './execution/tool-execution.service';
import { LayoutService } from './layout';
import { LanguagePickerService } from './language/language-picker.service';
import { PinnedToolsService } from './pinned-tools.service';
import { StorageService } from './storage.service';
import { ToolRegistryService } from './tool-registry.service';
import { WorkspaceSessionService } from './workspace/workspace-session.service';
import {
  MICROTOOLS,
  provideMicrotools,
  provideWorkbench,
  provideWorkbenchCommands,
  provideWorkbenchMenus,
} from './workbench-providers';

describe('workbench-providers', () => {
  const sampleToolA: MicrotoolDefinition = {
    id: 'tool-a',
    name: 'Tool A',
    category: 'text',
    description: 'First tool',
    icon: 'zap',
    tags: [],
    inputs: [{ id: 'text', label: 'Text', type: 'text', role: 'primary', defaultValue: 'abc' }],
    outputs: [{ id: 'out', label: 'Out', type: 'text' }],
    execute: (inputs: Record<string, unknown>) => ({
      output: String(inputs['text'] ?? ''),
      isValid: true,
    }),
  };

  const sampleToolB: MicrotoolDefinition = {
    id: 'tool-b',
    name: 'Tool B',
    category: 'web',
    description: 'Second tool',
    icon: 'globe',
    tags: [],
    inputs: [{ id: 'url', label: 'URL', type: 'text', role: 'primary', defaultValue: '' }],
    outputs: [{ id: 'out', label: 'Out', type: 'text' }],
    execute: () => ({ output: 'ok', isValid: true }),
  };

  beforeEach(() => {
    localStorage.clear();
  });

  it('provideMicrotools should bind MICROTOOLS token and register tools into ToolRegistryService', async () => {
    TestBed.configureTestingModule({
      providers: [provideMicrotools(sampleToolA, sampleToolB)],
    });

    await TestBed.inject(ApplicationInitStatus).donePromise;

    const registry = TestBed.inject(ToolRegistryService);
    const provided = TestBed.inject(MICROTOOLS);
    expect(provided.length).toBe(2);
    expect(registry.getTool('tool-a')?.name).toBe('Tool A');
    expect(registry.getTool('tool-b')?.name).toBe('Tool B');
  });

  it('provideWorkbenchCommands should register all 13 core commands and delegate execution', async () => {
    TestBed.configureTestingModule({
      providers: [provideMicrotools(sampleToolA), provideWorkbenchCommands()],
    });

    await TestBed.inject(ApplicationInitStatus).donePromise;

    const catalog = TestBed.inject(ActionCatalogService);
    const layout = TestBed.inject(LayoutService);
    const palette = TestBed.inject(CommandPaletteService);
    const session = TestBed.inject(WorkspaceSessionService);
    const execution = TestBed.inject(ToolExecutionService);
    const languagePicker = TestBed.inject(LanguagePickerService);

    const expectedIds = [
      'workbench.action.toggleSidebar',
      'workbench.action.toggleAuxiliary',
      'workbench.action.openSettings',
      'workbench.action.quickOpen',
      'workbench.action.showCommands',
      'workbench.action.showShortcuts',
      'workbench.action.openDocs',
      'workbench.action.closeActiveTab',
      'workbench.action.closeAllTabs',
      'workbench.action.shareState',
      'workbench.action.clearInput',
      'workbench.action.changeLanguageMode',
      'workbench.action.toggleEditorMode',
      'workbench.action.resetLayout',
      'workbench.action.about',
    ];

    expect(catalog.allCommands().length).toBe(15);
    for (const id of expectedIds) {
      expect(catalog.getCommand(id)).toBeDefined();
    }

    // No open tabs initially -> closeActiveTab, closeAllTabs, clearInput, changeLanguageMode, toggleEditorMode disabled
    expect(await catalog.executeCommand('workbench.action.closeActiveTab')).toBe(false);
    expect(await catalog.executeCommand('workbench.action.closeAllTabs')).toBe(false);
    expect(await catalog.executeCommand('workbench.action.clearInput')).toBe(false);
    expect(await catalog.executeCommand('workbench.action.changeLanguageMode')).toBe(false);
    expect(await catalog.executeCommand('workbench.action.toggleEditorMode')).toBe(false);

    session.selectTool('tool-a');
    expect(execution.values()['text']).toBe('abc');
    expect(await catalog.executeCommand('workbench.action.clearInput')).toBe(true);
    expect(execution.values()['text']).toBe('');

    expect(catalog.getCommand('workbench.action.changeLanguageMode')?.defaultHotkey).toBe(
      'Mod+Shift+L',
    );
    expect(await catalog.executeCommand('workbench.action.changeLanguageMode')).toBe(true);
    expect(languagePicker.isOpen()).toBe(true);
    languagePicker.close();

    expect(session.activeEditorMode()).toBe('monaco');
    expect(await catalog.executeCommand('workbench.action.toggleEditorMode')).toBe(true);
    expect(session.activeEditorMode()).toBe('plain');

    const sidebarBefore = layout.sidebarVisible();
    await catalog.executeCommand('workbench.action.toggleSidebar');
    expect(layout.sidebarVisible()).toBe(!sidebarBefore);

    await catalog.executeCommand('workbench.action.quickOpen');
    expect(palette.isOpen()).toBe(true);
    palette.close();

    await catalog.executeCommand('workbench.action.openSettings');
    expect(session.activeSystemView()).toBe('settings');

    await catalog.executeCommand('workbench.action.closeActiveTab');
    expect(session.activeSystemView()).toBeNull();
  });

  it('provideWorkbenchMenus should register File, Edit, Tools, View, Help menus', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideMicrotools(sampleToolA, sampleToolB),
        provideWorkbenchCommands(),
        provideWorkbenchMenus(),
      ],
    });

    await TestBed.inject(ApplicationInitStatus).donePromise;

    const menuService = TestBed.inject(MenuService);
    const groups = menuService.menus();
    expect(groups.map((g) => g.label)).toEqual(['File', 'Edit', 'Tools', 'View', 'Help']);

    const toolsMenu = groups.find((g) => g.id === 'tools')!;
    expect(toolsMenu.items.map((i) => i.label)).toEqual(['Tool A', 'Tool B']);

    const pinned = TestBed.inject(PinnedToolsService);
    pinned.togglePin('tool-b');
    const updatedToolsMenu = menuService.menus().find((g) => g.id === 'tools')!;
    expect(updatedToolsMenu.items[0].label).toBe('Tool B');
    expect(updatedToolsMenu.items[0].id).toContain('pinned');
    expect(updatedToolsMenu.items[1].isDivider).toBe(true);
    expect(updatedToolsMenu.items.slice(2).map((i) => i.label)).toEqual(['Tool A', 'Tool B']);
  });

  it('provideWorkbench should load pinned tools and restore defaultToolId when autoRestore is enabled', async () => {
    const preStorage = new StorageService();
    await preStorage.saveSettings({ pinnedTools: ['tool-a'] });

    TestBed.configureTestingModule({
      providers: [
        provideMicrotools(sampleToolA, sampleToolB),
        provideWorkbench({ defaultToolId: 'tool-b' }),
      ],
    });

    await TestBed.inject(ApplicationInitStatus).donePromise;

    const session = TestBed.inject(WorkspaceSessionService);
    const pinned = TestBed.inject(PinnedToolsService);
    const auxiliary = TestBed.inject(AuxiliaryPanelService);

    expect(session.activeTool()?.id).toBe('tool-b');
    expect(pinned.isPinned('tool-a')).toBe(true);
    expect(auxiliary.outputLogs().length).toBe(1);
    expect(auxiliary.outputLogs()[0].toolId).toBe('tool-b');
  });

  it('provideWorkbench should skip restoreOnStartup when autoRestore is false', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideMicrotools(sampleToolA),
        provideWorkbench({ defaultToolId: 'tool-a', autoRestore: false }),
      ],
    });

    const session = TestBed.inject(WorkspaceSessionService);
    const restoreSpy = vi.spyOn(session, 'restoreOnStartup');

    await TestBed.inject(ApplicationInitStatus).donePromise;
    expect(restoreSpy).not.toHaveBeenCalled();
    expect(session.activeTool()).toBeNull();
  });
});
