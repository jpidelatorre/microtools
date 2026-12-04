import 'fake-indexeddb/auto';
import { ApplicationInitStatus } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  ActionCatalogService,
  AuxiliaryPanelService,
  CommandPaletteService,
  LayoutService,
  NetworkStatusService,
  ThemeService,
  ToolExecutionService,
  ToolRegistryService,
  WorkspaceSessionService,
  WorkspaceTabService,
  provideMicrotools,
  provideWorkbench,
} from '@microtools/core';
import {
  dataFormatStudio,
  dataFormatStudioUi,
  diffStudio,
  diffStudioUi,
  textTransformerStudio,
  textTransformerStudioUi,
} from '@microtools/tools';
import { provideMonaco, provideToolUi } from '@microtools/ui';
import { App } from './app';

describe('App Component (IDE Shell Integration)', () => {
  let fixture: ComponentFixture<App>;
  let component: App;
  let toolRegistry: ToolRegistryService;
  let networkService: NetworkStatusService;
  let layoutService: LayoutService;
  let actionCatalog: ActionCatalogService;
  let commandPalette: CommandPaletteService;
  let workspaceTabs: WorkspaceTabService;
  let session: WorkspaceSessionService;
  let toolExecution: ToolExecutionService;
  let auxiliary: AuxiliaryPanelService;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideMicrotools(dataFormatStudio, textTransformerStudio, diffStudio),
        provideWorkbench({ defaultToolId: dataFormatStudio.id }),
        provideToolUi(dataFormatStudioUi, diffStudioUi, textTransformerStudioUi),
        provideMonaco({
          getWorker: () => ({ postMessage() {}, terminate() {} }) as unknown as Worker,
        }),
      ],
    }).compileComponents();

    await TestBed.inject(ApplicationInitStatus).donePromise;

    toolRegistry = TestBed.inject(ToolRegistryService);
    networkService = TestBed.inject(NetworkStatusService);
    layoutService = TestBed.inject(LayoutService);
    actionCatalog = TestBed.inject(ActionCatalogService);
    commandPalette = TestBed.inject(CommandPaletteService);
    workspaceTabs = TestBed.inject(WorkspaceTabService);
    session = TestBed.inject(WorkspaceSessionService);
    toolExecution = TestBed.inject(ToolExecutionService);
    auxiliary = TestBed.inject(AuxiliaryPanelService);

    fixture = TestBed.createComponent(App);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should register only the 3 production studios, core IDE commands, and render 3 top menus without Share/IDE Mode', () => {
    expect(component).toBeTruthy();

    const tools = toolRegistry.allTools();
    expect(tools.length).toBe(3);
    expect(tools.some((t) => t.id === 'tracer-text-tool')).toBe(false);
    expect(tools.some((t) => t.id === 'text-data-studio')).toBe(true);
    expect(tools.some((t) => t.id === 'text-transformer-studio')).toBe(true);
    expect(tools.some((t) => t.id === 'diff-studio')).toBe(true);

    expect(actionCatalog.getCommand('workbench.action.toggleSidebar')).toBeTruthy();
    expect(actionCatalog.getCommand('workbench.action.toggleAuxiliary')).toBeTruthy();
    expect(actionCatalog.getCommand('workbench.action.openSettings')).toBeTruthy();
    expect(actionCatalog.getCommand('workbench.action.quickOpen')).toBeTruthy();
    expect(actionCatalog.getCommand('workbench.action.showCommands')).toBeTruthy();
    expect(actionCatalog.getCommand('workbench.action.closeActiveTab')).toBeTruthy();
    expect(actionCatalog.getCommand('workbench.action.closeAllTabs')).toBeTruthy();
    expect(actionCatalog.getCommand('workbench.action.clearInput')).toBeTruthy();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('microtools-menu-bar')).toBeTruthy();
    const topButtons = compiled.querySelectorAll('.top-menu-btn');
    expect(topButtons.length).toBe(3);
    expect(topButtons[0].textContent?.trim()).toBe('File');
    expect(topButtons[1].textContent?.trim()).toBe('View');
    expect(topButtons[2].textContent?.trim()).toBe('Help');
    expect(compiled.querySelector('.share-btn')).toBeNull();
    expect(compiled.querySelector('.mode-badge')).toBeNull();
  });

  it('should open and close Command Palette when executing quickOpen and showCommands', async () => {
    expect(commandPalette.isOpen()).toBe(false);

    await actionCatalog.executeCommand('workbench.action.quickOpen');
    fixture.detectChanges();
    expect(commandPalette.isOpen()).toBe(true);
    expect(commandPalette.initialQuery()).toBe('');

    commandPalette.close();
    fixture.detectChanges();
    expect(commandPalette.isOpen()).toBe(false);

    await actionCatalog.executeCommand('workbench.action.showCommands');
    fixture.detectChanges();
    expect(commandPalette.isOpen()).toBe(true);
    expect(commandPalette.initialQuery()).toBe('>');
  });

  it('should omit Activity Bar, toggle Tool Explorer via MenuBar button, open tabs on selection, and show WorkspaceWelcome when closed', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('microtools-activity-bar')).toBeNull();
    expect(compiled.querySelector('microtools-tool-explorer')).toBeTruthy();

    // Toggle sidebar via MenuBar Explorer toggle button
    const explorerToggle = compiled.querySelector(
      '[data-testid="menubar-explorer-toggle"]',
    ) as HTMLButtonElement;
    expect(explorerToggle).toBeTruthy();
    expect(layoutService.sidebarVisible()).toBe(true);

    explorerToggle.click();
    fixture.detectChanges();
    expect(layoutService.sidebarVisible()).toBe(false);

    explorerToggle.click();
    fixture.detectChanges();
    expect(layoutService.sidebarVisible()).toBe(true);

    // Opening mobile drawer closes sidebar
    component.onMobileDrawerOpenChange(true);
    fixture.detectChanges();
    expect(layoutService.sidebarVisible()).toBe(false);
    layoutService.setSidebarVisible(true);
    fixture.detectChanges();

    // Select a tool from Tool Explorer
    const diffExplorerBtn = compiled.querySelector(
      '[data-testid="tool-tree-item-diff-studio"] .tool-item-select',
    ) as HTMLButtonElement;
    expect(diffExplorerBtn).toBeTruthy();
    diffExplorerBtn.click();
    fixture.detectChanges();

    expect(session.activeTool()?.id).toBe('diff-studio');
    expect(workspaceTabs.activeTab()?.toolId).toBe('diff-studio');
    expect(compiled.querySelector('microtools-workspace-tab-strip')).toBeTruthy();
    expect(compiled.querySelector('microtools-tool-workspace')).toBeTruthy();

    // Close all tabs -> WorkspaceWelcome renders
    session.closeAllTabs();
    fixture.detectChanges();

    expect(session.activeTool()).toBeNull();
    expect(compiled.querySelector('microtools-workspace-welcome')).toBeTruthy();
  });

  it('should preserve isolated inputs and options across multiple tabs via WorkspaceSessionService', () => {
    session.selectTool('diff-studio');
    const tab1Id = session.activeTabId()!;
    fixture.detectChanges();

    toolExecution.patchValues({
      originalText: 'Original Diff 1',
      modifiedText: 'Modified Diff 1',
    });
    fixture.detectChanges();

    session.duplicateTab(tab1Id);
    const tab2Id = session.activeTabId()!;
    expect(tab2Id).not.toBe(tab1Id);
    fixture.detectChanges();

    toolExecution.patchValues({
      originalText: 'Original Diff 2',
      modifiedText: 'Modified Diff 2',
    });
    fixture.detectChanges();

    session.activateTab(tab1Id);
    fixture.detectChanges();

    expect(toolExecution.values()['originalText']).toBe('Original Diff 1');
    expect(toolExecution.values()['modifiedText']).toBe('Modified Diff 1');

    session.activateTab(tab2Id);
    fixture.detectChanges();

    expect(toolExecution.values()['originalText']).toBe('Original Diff 2');
    expect(toolExecution.values()['modifiedText']).toBe('Modified Diff 2');
  });

  it('should open Settings, About, Documentation, and Shortcuts System View Tabs and preserve background tool state', () => {
    session.selectTool('text-data-studio');
    toolExecution.setValue('sourceText', 'sample tool payload');
    fixture.detectChanges();

    // Open Settings via MenuBar Settings button
    const compiled = fixture.nativeElement as HTMLElement;
    const settingsBtn = compiled.querySelector('.settings-btn') as HTMLButtonElement;
    expect(settingsBtn).toBeTruthy();
    settingsBtn.click();
    fixture.detectChanges();

    expect(workspaceTabs.activeTab()?.toolId).toBe('system:settings');
    expect(session.activeSystemView()).toBe('settings');
    expect(session.activeTool()).toBeNull();

    expect(compiled.querySelector('microtools-system-view')).toBeTruthy();
    expect(compiled.textContent).toContain('Workspace Settings');

    // Open other system views
    session.openSystemView('about');
    fixture.detectChanges();
    expect(workspaceTabs.activeTab()?.toolId).toBe('system:about');
    expect(session.activeSystemView()).toBe('about');

    session.openSystemView('docs');
    fixture.detectChanges();
    expect(workspaceTabs.activeTab()?.toolId).toBe('system:docs');
    expect(session.activeSystemView()).toBe('docs');

    session.openSystemView('shortcuts');
    fixture.detectChanges();
    expect(workspaceTabs.activeTab()?.toolId).toBe('system:shortcuts');
    expect(session.activeSystemView()).toBe('shortcuts');

    // Switch back to tool tab and verify state preserved
    const toolTab = workspaceTabs.openTabs().find((t) => t.toolId === 'text-data-studio');
    expect(toolTab).toBeTruthy();
    session.activateTab(toolTab!.id);
    fixture.detectChanges();

    expect(session.activeSystemView()).toBeNull();
    expect(session.activeTool()?.id).toBe('text-data-studio');
    expect(toolExecution.values()['sourceText']).toBe('sample tool payload');
  });

  it('should render Data Format Studio and Text Transformer in ToolWorkspaceHost without legacy headers', () => {
    session.selectTool('text-data-studio');
    toolExecution.setValue(
      'sourceText',
      '<catalog><book id="1"><title>Angular 22</title></book></catalog>',
    );
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.tool-meta-header')).toBeNull();
    expect(compiled.querySelector('.active-tool-name')).toBeNull();
    expect(compiled.querySelector('.active-tool-desc')).toBeNull();

    const workspace = compiled.querySelector('.active-tool-workspace');
    expect(workspace).toBeTruthy();
    expect(workspace?.getAttribute('role')).toBe('region');
    expect(workspace?.getAttribute('aria-label')).toBe('Data Format Studio workspace');
    expect(compiled.querySelector('.shell-options-bar')).toBeTruthy();

    expect(compiled.querySelectorAll('.pane-header').length).toBe(0);

    // Auto-detect XML in Status Bar and JSON -> YAML conversion
    expect(toolExecution.inputLanguage()).toBe('xml');
    expect(
      compiled.querySelector('[data-testid="status-input-language-btn"]')?.textContent?.trim(),
    ).toBe('⚡ XML');

    toolExecution.patchValues({
      sourceText: '{"app":"microtools","fast":true}',
      operation: 'convert',
      targetFormat: 'yaml',
    });
    fixture.detectChanges();
    expect(toolExecution.result().output).toContain('app: microtools');
    expect(toolExecution.result().output).toContain('fast: true');

    // Text Transformer Studio
    session.selectTool('text-transformer-studio');
    toolExecution.patchValues({
      inputText: 'hello_world',
      transformCategory: 'case',
      caseType: 'pascal',
    });
    fixture.detectChanges();

    expect(compiled.querySelector('select[aria-label="Transform Category"]')).toBeTruthy();
    expect(toolExecution.result().output).toBe('HelloWorld');
  });

  it('should render Diff Studio custom workspace, swap inputs, and show diff stats', () => {
    session.selectTool('diff-studio');
    toolExecution.patchValues({
      originalText: 'Line A\nLine B',
      modifiedText: 'Line A\nLine C',
    });
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('microtools-diff-studio-workspace')).toBeTruthy();
    expect(compiled.querySelectorAll('microtools-monaco-diff').length).toBe(1);
    expect(compiled.querySelectorAll('.diff-input-col').length).toBe(0);

    const swapBtn = compiled.querySelector('button[data-testid="swap-diff"]') as HTMLButtonElement;
    expect(swapBtn).toBeTruthy();
    swapBtn.click();
    fixture.detectChanges();

    expect(toolExecution.values()['originalText']).toBe('Line A\nLine C');
    expect(toolExecution.values()['modifiedText']).toBe('Line A\nLine B');

    const statsBar = compiled.querySelector('.diff-stats-bar');
    expect(statsBar).toBeTruthy();
    expect(statsBar?.textContent).toContain('Added');
    expect(statsBar?.textContent).toContain('Removed');
    expect(statsBar?.textContent).toContain('% Match');
  });

  it('should render live error banner and report diagnostics, metrics, and output logs in Auxiliary Panel', () => {
    const themeService = TestBed.inject(ThemeService);
    session.selectTool('text-data-studio');
    toolExecution.setValue('sourceText', '{"invalid": json');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const errorBanner = compiled.querySelector('.error-banner');
    expect(errorBanner).toBeTruthy();
    expect(errorBanner?.textContent).toContain('Error:');

    expect(compiled.querySelector('microtools-auxiliary-panel')).toBeTruthy();
    const problems = auxiliary.diagnosticProblems();
    expect(problems.length).toBeGreaterThan(0);
    expect(problems[0].severity).toBe('error');
    expect(compiled.textContent).toContain('Problems');

    // Valid execution updates metrics & output logs
    toolExecution.setValue('sourceText', '{"app":"microtools"}');
    fixture.detectChanges();

    const metrics = auxiliary.executionMetrics();
    expect(metrics).toBeTruthy();
    expect(metrics?.inputChars).toBe(20);
    expect(metrics?.inputBytes).toBe(20);

    const logs = auxiliary.outputLogs();
    expect(logs.length).toBeGreaterThan(0);
    expect(logs[0].status).toBe('success');

    auxiliary.clearLogs();
    fixture.detectChanges();
    expect(auxiliary.outputLogs().length).toBe(0);

    // Theme switching
    themeService.setTheme('vs-light');
    fixture.detectChanges();
    expect(themeService.theme()).toBe('vs-light');

    themeService.setTheme('hc-black');
    fixture.detectChanges();
    expect(themeService.theme()).toBe('hc-black');

    themeService.setTheme('vs-dark');
    fixture.detectChanges();
    expect(themeService.theme()).toBe('vs-dark');
  });

  it('should render semantic ARIA landmarks and offline indicator badge', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('header[role="banner"]')).toBeTruthy();
    expect(compiled.querySelector('main[role="main"]')).toBeTruthy();
    expect(compiled.querySelector('footer[role="contentinfo"]')).toBeTruthy();

    networkService.setIsOnline(false);
    fixture.detectChanges();

    expect(compiled.querySelector('microtools-offline-indicator')).toBeNull();
    expect(compiled.querySelector('microtools-status-bar')).toBeTruthy();
    const networkPill = compiled.querySelector('[data-testid="status-network-pill"]');
    expect(networkPill?.textContent).toContain('Offline');
    expect(networkPill?.classList.contains('offline')).toBe(true);
  });

  it('should persist workspace session and layout in localStorage and preserve state across 3-tier responsive breakpoints', async () => {
    session.selectTool('text-data-studio');
    toolExecution.setValue('sourceText', '{"persistence":"verified"}');
    session.selectTool('diff-studio');
    toolExecution.setValue('originalText', 'left side diff');
    session.saveSession();

    const rawSession = localStorage.getItem('microtools:session');
    expect(rawSession).toBeTruthy();
    const parsedSession = JSON.parse(rawSession!);
    expect(parsedSession.tabs.length).toBeGreaterThanOrEqual(2);

    session.closeAllTabs();
    expect(workspaceTabs.openTabs().length).toBe(0);

    // Simulate reload with persisted localStorage session
    localStorage.setItem('microtools:session', rawSession!);
    await session.restoreOnStartup();
    expect(workspaceTabs.openTabs().length).toBe(parsedSession.tabs.length);
    expect(workspaceTabs.activeTab()?.toolId).toBe('diff-studio');

    // Layout persistence
    layoutService.setSidebarWidth(350);
    layoutService.setAuxiliaryHeight(220);
    layoutService.setAuxiliaryVisible(true);
    const rawLayout = localStorage.getItem('microtools:layout');
    expect(rawLayout).toBeTruthy();
    const parsedLayout = JSON.parse(rawLayout!);
    expect(parsedLayout.sidebarWidth).toBe(350);
    expect(parsedLayout.auxiliaryHeight).toBe(220);
    expect(parsedLayout.auxiliaryVisible).toBe(true);

    // 3-tier responsive breakpoints
    session.selectTool('text-data-studio');
    toolExecution.setValue('sourceText', '{"breakpoint":"preservation"}');
    fixture.detectChanges();

    layoutService.setViewportWidth(1280);
    fixture.detectChanges();
    expect(layoutService.deviceTier()).toBe('desktop');
    expect(toolExecution.values()['sourceText']).toBe('{"breakpoint":"preservation"}');

    layoutService.setViewportWidth(900);
    fixture.detectChanges();
    expect(layoutService.deviceTier()).toBe('tablet');
    expect(toolExecution.values()['sourceText']).toBe('{"breakpoint":"preservation"}');
    expect(workspaceTabs.activeTab()?.toolId).toBe('text-data-studio');

    layoutService.setViewportWidth(480);
    fixture.detectChanges();
    expect(layoutService.deviceTier()).toBe('mobile');
    expect(toolExecution.values()['sourceText']).toBe('{"breakpoint":"preservation"}');
    expect(workspaceTabs.activeTab()?.toolId).toBe('text-data-studio');
  });
});
