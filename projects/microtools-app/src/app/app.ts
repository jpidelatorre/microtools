import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import {
  ActionCatalogService,
  AuxiliaryPanelService,
  LanguageSelectionService,
  LayoutService,
  MenuService,
  PinnedToolsService,
  StorageService,
  ToolExecutionService,
  ToolRegistryService,
  WorkspaceSessionService,
} from '@microtools/core';
import {
  AuxiliaryPanel,
  CommandPalette,
  IdeShell,
  LanguageSelectorDialog,
  MenuBar,
  StatusBar,
  SystemView,
  ToolExplorer,
  ToolWorkspaceHost,
  WorkspaceTabStrip,
  WorkspaceWelcome,
} from '@microtools/ui';

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    IdeShell,
    MenuBar,
    ToolExplorer,
    CommandPalette,
    LanguageSelectorDialog,
    WorkspaceTabStrip,
    WorkspaceWelcome,
    SystemView,
    AuxiliaryPanel,
    ToolWorkspaceHost,
    StatusBar,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly layout = inject(LayoutService);
  protected readonly menuService = inject(MenuService);
  protected readonly session = inject(WorkspaceSessionService);
  protected readonly auxiliary = inject(AuxiliaryPanelService);
  protected readonly pinnedTools = inject(PinnedToolsService);
  protected readonly languageSelection = inject(LanguageSelectionService);
  protected readonly actionCatalog = inject(ActionCatalogService);
  protected readonly toolRegistry = inject(ToolRegistryService);
  protected readonly toolExecution = inject(ToolExecutionService);
  protected readonly storage = inject(StorageService);

  protected readonly tools = this.toolRegistry.allTools;
  protected readonly commands = this.actionCatalog.allCommands;

  onMobileDrawerOpenChange(open: boolean): void {
    if (open) {
      this.layout.setSidebarVisible(false);
    }
  }
}
