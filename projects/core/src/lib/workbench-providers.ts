import {
  EnvironmentProviders,
  InjectionToken,
  inject,
  makeEnvironmentProviders,
  provideAppInitializer,
} from '@angular/core';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import { ActionCatalogService } from './action-catalog/action-catalog.service';
import { CommandPaletteService } from './action-catalog/command-palette.service';
import { HotkeyRegistryService } from './action-catalog/hotkey-registry.service';
import { MenuService } from './action-catalog/menu.service';
import { AuxiliaryPanelService } from './auxiliary/auxiliary-panel.service';
import { ToolExecutionService } from './execution/tool-execution.service';
import { LanguagePickerService } from './language/language-picker.service';
import { LayoutService } from './layout';
import { PinnedToolsService } from './pinned-tools.service';
import { ThemeService } from './theme.service';
import { ToolRegistryService } from './tool-registry.service';
import { WorkspaceSessionService } from './workspace/workspace-session.service';

export const MICROTOOLS = new InjectionToken<MicrotoolDefinition[]>('MICROTOOLS');

export interface WorkbenchOptions {
  defaultToolId?: string;
  autoRestore?: boolean;
}

function registerProvidedMicrotools(
  registry: ToolRegistryService,
  provided: readonly (MicrotoolDefinition | MicrotoolDefinition[])[] | null,
): void {
  if (!provided) return;
  for (const entry of provided) {
    const list = Array.isArray(entry) ? entry : [entry];
    for (const tool of list) {
      if (!registry.getTool(tool.id)) {
        registry.registerTool(tool);
      }
    }
  }
}

export function provideMicrotools(...tools: MicrotoolDefinition[]): EnvironmentProviders {
  return makeEnvironmentProviders([
    ...tools.map((tool) => ({ provide: MICROTOOLS, useValue: tool, multi: true })),
    provideAppInitializer(() => {
      const registry = inject(ToolRegistryService);
      const provided = inject(MICROTOOLS, { optional: true });
      registerProvidedMicrotools(registry, provided);
    }),
  ]);
}

export function provideWorkbenchCommands(): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideAppInitializer(() => {
      const catalog = inject(ActionCatalogService);
      const layout = inject(LayoutService);
      const palette = inject(CommandPaletteService);
      const session = inject(WorkspaceSessionService);
      const execution = inject(ToolExecutionService);
      const languagePicker = inject(LanguagePickerService);

      catalog.registerCommands([
        {
          id: 'workbench.action.toggleSidebar',
          title: 'Toggle Primary Side Bar',
          category: 'View',
          defaultHotkey: 'Mod+B',
          scope: 'global',
          handler: () => layout.toggleSidebar(),
        },
        {
          id: 'workbench.action.toggleAuxiliary',
          title: 'Toggle Auxiliary Panel',
          category: 'View',
          defaultHotkey: 'Mod+J',
          scope: 'global',
          handler: () => layout.toggleAuxiliary(),
        },
        {
          id: 'workbench.action.openSettings',
          title: 'Open Settings',
          category: 'Settings',
          defaultHotkey: 'Mod+,',
          scope: 'global',
          handler: () => session.openSystemView('settings'),
        },
        {
          id: 'workbench.action.quickOpen',
          title: 'Quick Open Tools',
          category: 'Tools',
          defaultHotkey: 'Mod+P',
          scope: 'global',
          handler: () => palette.open(''),
        },
        {
          id: 'workbench.action.showCommands',
          title: 'Show All Commands',
          category: 'View',
          defaultHotkey: 'Mod+Shift+P',
          scope: 'global',
          handler: () => palette.openCommands(),
        },
        {
          id: 'workbench.action.showShortcuts',
          title: 'Keyboard Shortcuts Reference',
          category: 'Help',
          defaultHotkey: '?',
          scope: 'global',
          handler: () => session.openSystemView('shortcuts'),
        },
        {
          id: 'workbench.action.openDocs',
          title: 'Documentation & Feature Guides',
          category: 'Help',
          scope: 'global',
          handler: () => session.openSystemView('docs'),
        },
        {
          id: 'workbench.action.closeActiveTab',
          title: 'Close Active Tab',
          category: 'View',
          defaultHotkey: 'Mod+W',
          scope: 'global',
          isEnabled: () => session.activeTab() !== null,
          handler: () => {
            const activeId = session.activeTabId();
            if (activeId) {
              session.closeTab(activeId);
            }
          },
        },
        {
          id: 'workbench.action.closeAllTabs',
          title: 'Close All Tabs',
          category: 'View',
          scope: 'global',
          isEnabled: () => session.openTabs().length > 0,
          handler: () => session.closeAllTabs(),
        },
        {
          id: 'workbench.action.shareState',
          title: 'Share State via Micro-URL',
          category: 'Workspace',
          scope: 'global',
          handler: async () => {
            await session.shareActiveToolState();
          },
        },
        {
          id: 'workbench.action.clearInput',
          title: 'Clear Current Input',
          category: 'Workspace',
          scope: 'tool',
          isEnabled: () => execution.hasPrimaryInputContent(),
          handler: () => execution.clearPrimaryInputs(),
        },
        {
          id: 'workbench.action.changeLanguageMode',
          title: 'Change Language Mode',
          category: 'View',
          defaultHotkey: 'Mod+Shift+L',
          scope: 'tool',
          isEnabled: () => execution.statusBarLanguageState().mode !== 'none',
          handler: () => languagePicker.open('input'),
        },
        {
          id: 'workbench.action.toggleEditorMode',
          title: 'Toggle Plain Text / Monaco Editor',
          category: 'View',
          scope: 'tool',
          isEnabled: () => session.activeTool() !== null,
          handler: () => session.toggleActiveEditorMode(),
        },
        {
          id: 'workbench.action.resetLayout',
          title: 'Reset View Layout',
          category: 'View',
          scope: 'global',
          handler: () => layout.resetLayout(),
        },
        {
          id: 'workbench.action.about',
          title: 'About Microtools IDE',
          category: 'Help',
          scope: 'global',
          handler: () => session.openSystemView('about'),
        },
      ]);
    }),
  ]);
}

export function provideWorkbenchMenus(): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideAppInitializer(() => {
      const menuService = inject(MenuService);
      const toolRegistry = inject(ToolRegistryService);
      const session = inject(WorkspaceSessionService);
      const pinnedTools = inject(PinnedToolsService);

      menuService.registerGroups([
        {
          id: 'file',
          label: 'File',
          items: [
            {
              id: 'file.quickOpen',
              commandId: 'workbench.action.quickOpen',
              label: 'Quick Open / New Tab...',
            },
            {
              id: 'file.closeTab',
              commandId: 'workbench.action.closeActiveTab',
              label: 'Close Tab',
            },
            {
              id: 'file.closeAll',
              commandId: 'workbench.action.closeAllTabs',
              label: 'Close All Tabs',
            },
            { id: 'file.div1', isDivider: true },
            {
              id: 'file.share',
              commandId: 'workbench.action.shareState',
              label: 'Share via Micro-URL',
            },
            { id: 'file.div2', isDivider: true },
            {
              id: 'file.settings',
              commandId: 'workbench.action.openSettings',
              label: 'Settings',
            },
          ],
        },
        {
          id: 'edit',
          label: 'Edit',
          items: [
            {
              id: 'edit.clear',
              commandId: 'workbench.action.clearInput',
              label: 'Clear Input',
            },
          ],
        },
        {
          id: 'tools',
          label: 'Tools',
          items: () => {
            const allTools = toolRegistry.allTools();
            const pinnedIds = pinnedTools.pinnedTools();
            const pinnedItems = pinnedIds
              .map((id) => allTools.find((t) => t.id === id))
              .filter((tool): tool is NonNullable<typeof tool> => Boolean(tool))
              .map((tool) => ({
                id: `pinned.${tool.id}`,
                label: tool.name,
                icon: tool.icon,
                handler: () => session.selectTool(tool.id),
              }));

            const allItems = allTools.map((tool) => ({
              id: `tool.${tool.id}`,
              label: tool.name,
              icon: tool.icon,
              handler: () => session.selectTool(tool.id),
            }));

            if (pinnedItems.length === 0) {
              return allItems;
            }

            return [
              ...pinnedItems,
              { id: 'tools.pinned-divider', label: '', isDivider: true },
              ...allItems,
            ];
          },
        },
        {
          id: 'view',
          label: 'View',
          items: [
            {
              id: 'view.toggleSidebar',
              commandId: 'workbench.action.toggleSidebar',
              label: 'Toggle Primary Side Bar',
            },
            {
              id: 'view.toggleAuxiliary',
              commandId: 'workbench.action.toggleAuxiliary',
              label: 'Toggle Auxiliary Panel',
            },
            { id: 'view.div1', isDivider: true },
            {
              id: 'view.commands',
              commandId: 'workbench.action.showCommands',
              label: 'Command Palette...',
            },
            {
              id: 'view.quickOpen',
              commandId: 'workbench.action.quickOpen',
              label: 'Quick Open Tools...',
            },
            { id: 'view.div2', isDivider: true },
            {
              id: 'view.resetLayout',
              commandId: 'workbench.action.resetLayout',
              label: 'Reset View Layout',
            },
          ],
        },
        {
          id: 'help',
          label: 'Help',
          items: [
            {
              id: 'help.shortcuts',
              commandId: 'workbench.action.showShortcuts',
              label: 'Keyboard Shortcuts Reference',
            },
            {
              id: 'help.docs',
              commandId: 'workbench.action.openDocs',
              label: 'Documentation & Guides',
            },
            { id: 'help.div1', isDivider: true },
            {
              id: 'help.about',
              commandId: 'workbench.action.about',
              label: 'About Microtools IDE',
            },
          ],
        },
      ]);
    }),
  ]);
}

export function provideWorkbench(options?: WorkbenchOptions): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideWorkbenchCommands(),
    provideWorkbenchMenus(),
    provideAppInitializer(() => {
      // Ensure MICROTOOLS are registered before restoreOnStartup regardless of provider order
      const registry = inject(ToolRegistryService);
      const provided = inject(MICROTOOLS, { optional: true });
      registerProvidedMicrotools(registry, provided);

      // Eagerly activate global keyboard shortcut listener, theme DOM sync, and auxiliary log recording
      inject(HotkeyRegistryService);
      inject(ThemeService);
      inject(AuxiliaryPanelService);

      const pinnedTools = inject(PinnedToolsService);
      const session = inject(WorkspaceSessionService);

      if (options?.autoRestore !== false) {
        const hash = typeof window !== 'undefined' ? window.location.hash : undefined;
        return Promise.all([
          pinnedTools.load(),
          session.restoreOnStartup(hash, options?.defaultToolId),
        ]).then(() => undefined);
      }

      return pinnedTools.load();
    }),
  ]);
}
