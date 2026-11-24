import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import {
  ActionCatalogService,
  AuxiliaryPanelService,
  CommandPaletteService,
  LayoutService,
  MenuService,
  PinnedToolsService,
  SidebarView,
  StorageService,
  ToolExecutionService,
  ToolRegistryService,
  WorkspaceSessionService,
} from '@microtools/core';
import {
  ActivityBar,
  AuxiliaryPanel,
  CommandPalette,
  IdeShell,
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
    ActivityBar,
    ToolExplorer,
    CommandPalette,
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
  protected readonly title = signal('Microtools');
  protected readonly layout = inject(LayoutService);
  protected readonly menuService = inject(MenuService);
  protected readonly session = inject(WorkspaceSessionService);
  protected readonly auxiliary = inject(AuxiliaryPanelService);
  protected readonly pinnedTools = inject(PinnedToolsService);
  protected readonly commandPalette = inject(CommandPaletteService);
  protected readonly actionCatalog = inject(ActionCatalogService);
  protected readonly toolRegistry = inject(ToolRegistryService);
  protected readonly toolExecution = inject(ToolExecutionService);
  protected readonly storage = inject(StorageService);

  protected readonly tools = this.toolRegistry.allTools;
  protected readonly commands = this.actionCatalog.allCommands;

  onActivityBarToggle(view: string): void {
    if (view === 'settings') {
      this.session.openSystemView('settings');
      return;
    }
    this.layout.toggleSidebarView(view as SidebarView);
  }
}
