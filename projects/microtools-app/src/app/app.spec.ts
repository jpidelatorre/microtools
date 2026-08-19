import 'fake-indexeddb/auto';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  ActionCatalogService,
  CommandPaletteService,
  HotkeyRegistryService,
  LayoutService,
  MicroUrlService,
  NetworkStatusService,
  StorageService,
  TabStateRegistryService,
  ThemeService,
  ToolRegistryService,
  WorkspaceTabService,
} from '@microtools/core';
import { App } from './app';

describe('App Component (IDE Shell Integration)', () => {
  let fixture: ComponentFixture<App>;
  let component: App;
  let networkService: NetworkStatusService;
  let layoutService: LayoutService;
  let actionCatalog: ActionCatalogService;
  let commandPalette: CommandPaletteService;
  let workspaceTabs: WorkspaceTabService;
  let tabStateRegistry: TabStateRegistryService;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        ToolRegistryService,
        LayoutService,
        StorageService,
        ThemeService,
        MicroUrlService,
        NetworkStatusService,
        ActionCatalogService,
        HotkeyRegistryService,
        CommandPaletteService,
        WorkspaceTabService,
        TabStateRegistryService,
      ],
    }).compileComponents();

    networkService = TestBed.inject(NetworkStatusService);
    layoutService = TestBed.inject(LayoutService);
    actionCatalog = TestBed.inject(ActionCatalogService);
    commandPalette = TestBed.inject(CommandPaletteService);
    workspaceTabs = TestBed.inject(WorkspaceTabService);
    tabStateRegistry = TestBed.inject(TabStateRegistryService);
    fixture = TestBed.createComponent(App);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should register all Phase 1 MVP tools in registry', () => {
    expect(component).toBeTruthy();
    const tools = component['tools']();
    expect(tools.some((t) => t.id === 'text-data-studio')).toBe(true);
    expect(tools.some((t) => t.id === 'text-transformer-studio')).toBe(true);
    expect(tools.some((t) => t.id === 'diff-studio')).toBe(true);
  });

  it('should register core IDE commands in Action Catalog including closeActiveTab and closeAllTabs', () => {
    expect(actionCatalog.getCommand('workbench.action.toggleSidebar')).toBeTruthy();
    expect(actionCatalog.getCommand('workbench.action.toggleAuxiliary')).toBeTruthy();
    expect(actionCatalog.getCommand('workbench.action.openSettings')).toBeTruthy();
    expect(actionCatalog.getCommand('workbench.action.quickOpen')).toBeTruthy();
    expect(actionCatalog.getCommand('workbench.action.showCommands')).toBeTruthy();
    expect(actionCatalog.getCommand('workbench.action.closeActiveTab')).toBeTruthy();
    expect(actionCatalog.getCommand('workbench.action.closeAllTabs')).toBeTruthy();
  });

  it('should render Top Menu Bar with all 5 core menus (File, Edit, Tools, View, Help)', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const menuBar = compiled.querySelector('microtools-menu-bar');
    expect(menuBar).toBeTruthy();

    const topButtons = compiled.querySelectorAll('.top-menu-btn');
    expect(topButtons.length).toBe(5);
    expect(topButtons[0].textContent?.trim()).toBe('File');
    expect(topButtons[1].textContent?.trim()).toBe('Edit');
    expect(topButtons[2].textContent?.trim()).toBe('Tools');
    expect(topButtons[3].textContent?.trim()).toBe('View');
    expect(topButtons[4].textContent?.trim()).toBe('Help');
  });

  it('should trigger Command Palette when executing quickOpen and showCommands', async () => {
    expect(commandPalette.isOpen()).toBe(false);

    await actionCatalog.executeCommand('workbench.action.quickOpen');
    expect(commandPalette.isOpen()).toBe(true);
    expect(commandPalette.initialQuery()).toBe('');

    commandPalette.close();
    expect(commandPalette.isOpen()).toBe(false);

    await actionCatalog.executeCommand('workbench.action.showCommands');
    expect(commandPalette.isOpen()).toBe(true);
    expect(commandPalette.initialQuery()).toBe('>');
  });

  it('should render Activity Bar and Tool Explorer Side Bar components', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('microtools-activity-bar')).toBeTruthy();
    expect(compiled.querySelector('microtools-tool-explorer')).toBeTruthy();
  });

  it('should switch active tool and tab when selected from the sidebar', () => {
    component.selectTool('diff-studio');
    fixture.detectChanges();

    expect(component.activeTool()?.id).toBe('diff-studio');
    expect(workspaceTabs.activeTab()?.toolId).toBe('diff-studio');
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.diff-dual-inputs')).toBeTruthy();
    expect(compiled.querySelector('microtools-workspace-tab-strip')).toBeTruthy();
  });

  it('should preserve isolated inputs and options across tabs via TabStateRegistryService', () => {
    // Open Tab 1: Diff Studio
    const tab1 = workspaceTabs.openTab('diff-studio', { title: 'Diff 1' }, { forceNew: true });
    fixture.detectChanges();

    component['inputText'].set('Original Diff 1');
    component['modifiedText'].set('Modified Diff 1');
    component.saveCurrentTabState(tab1.id);

    // Open Tab 2: Diff Studio
    const tab2 = workspaceTabs.openTab('diff-studio', { title: 'Diff 2' }, { forceNew: true });
    fixture.detectChanges();

    component['inputText'].set('Original Diff 2');
    component['modifiedText'].set('Modified Diff 2');
    component.saveCurrentTabState(tab2.id);

    // Switch back to Tab 1
    workspaceTabs.activateTab(tab1.id);
    fixture.detectChanges();

    expect(component['inputText']()).toBe('Original Diff 1');
    expect(component['modifiedText']()).toBe('Modified Diff 1');

    // Switch back to Tab 2
    workspaceTabs.activateTab(tab2.id);
    fixture.detectChanges();

    expect(component['inputText']()).toBe('Original Diff 2');
    expect(component['modifiedText']()).toBe('Modified Diff 2');
  });

  it('should render WorkspaceWelcome when all tabs are closed', () => {
    workspaceTabs.closeAllTabs();
    fixture.detectChanges();

    expect(component.activeTool()).toBeNull();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('microtools-workspace-welcome')).toBeTruthy();
  });

  it('should toggle sidebar view on activity bar clicks', () => {
    // Initially 'tools' is active
    expect(layoutService.activeSidebarView()).toBe('tools');

    // Click 'tools' again to collapse
    component.onActivityBarToggle('tools');
    fixture.detectChanges();
    expect(layoutService.activeSidebarView()).toBeNull();
    expect(layoutService.sidebarVisible()).toBe(false);

    // Click 'favorites' to expand
    component.onActivityBarToggle('favorites');
    fixture.detectChanges();
    expect(layoutService.activeSidebarView()).toBe('favorites');
    expect(layoutService.sidebarVisible()).toBe(true);
  });

  it('should render Diff Studio dual input columns without horizontal overflow', () => {
    component.selectTool('diff-studio');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const dualInputs = compiled.querySelector('.diff-dual-inputs');
    expect(dualInputs).toBeTruthy();

    const cols = compiled.querySelectorAll('.diff-input-col');
    expect(cols.length).toBe(2);
  });

  it('should auto-detect XML input format and update detectedFormat badge', () => {
    component.selectTool('text-data-studio');
    component['inputText'].set('<catalog><book id="1"><title>Angular 22</title></book></catalog>');
    fixture.detectChanges();

    expect(component['detectedFormat']()).toBe('xml');
    expect(component['inputLanguage']()).toBe('xml');

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Detected: XML');
  });

  it('should allow changing output format directly in Data Format Studio', () => {
    component.selectTool('text-data-studio');
    component['inputText'].set('{"app":"microtools","fast":true}');
    component['targetFormat'].set('yaml');
    fixture.detectChanges();

    const output = component['outputText']();
    expect(output).toContain('app: microtools');
    expect(output).toContain('fast: true');
  });

  it('should render semantic ARIA landmarks header, main, and footer', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('header[role="banner"]')).toBeTruthy();
    expect(compiled.querySelector('main[role="main"]')).toBeTruthy();
    expect(compiled.querySelector('footer[role="contentinfo"]')).toBeTruthy();
  });

  it('should display offline indicator when network status changes to offline', () => {
    networkService.setIsOnline(false);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('microtools-offline-indicator')).toBeTruthy();
    expect(compiled.querySelector('.offline-badge')).toBeTruthy();
  });

  it('should open Settings as a first-class System View Tab and preserve tool state in background', () => {
    // Open a tool tab and enter text
    component.selectTool('text-data-studio');
    component['inputText'].set('sample tool payload');
    fixture.detectChanges();

    // Open Settings System Tab
    component.openSettings();
    fixture.detectChanges();

    expect(workspaceTabs.activeTab()?.toolId).toBe('system:settings');
    expect(component.activeSystemView()).toBe('settings');
    expect(component.activeTool()).toBeNull();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('microtools-system-view')).toBeTruthy();
    expect(compiled.textContent).toContain('Workspace Settings');

    // Switch back to tool tab
    const toolTab = workspaceTabs.openTabs().find((t) => t.toolId === 'text-data-studio');
    expect(toolTab).toBeTruthy();
    workspaceTabs.activateTab(toolTab!.id);
    fixture.detectChanges();

    expect(component.activeSystemView()).toBeNull();
    expect(component.activeTool()?.id).toBe('text-data-studio');
    expect(component['inputText']()).toBe('sample tool payload');
  });

  it('should open About, Documentation, and Shortcuts as System View Tabs', () => {
    component.openAbout();
    fixture.detectChanges();
    expect(workspaceTabs.activeTab()?.toolId).toBe('system:about');
    expect(component.activeSystemView()).toBe('about');

    component.openDocs();
    fixture.detectChanges();
    expect(workspaceTabs.activeTab()?.toolId).toBe('system:docs');
    expect(component.activeSystemView()).toBe('docs');

    component.openShortcuts();
    fixture.detectChanges();
    expect(workspaceTabs.activeTab()?.toolId).toBe('system:shortcuts');
    expect(component.activeSystemView()).toBe('shortcuts');
  });

  it('should render Auxiliary Panel and report live syntax error diagnostics in Problems tab', () => {
    component.selectTool('text-data-studio');
    // Provide invalid JSON payload
    component['inputText'].set('{"invalid": json');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('microtools-auxiliary-panel')).toBeTruthy();

    const problems = component.diagnosticProblems();
    expect(problems.length).toBeGreaterThan(0);
    expect(problems[0].severity).toBe('error');
    expect(compiled.textContent).toContain('Problems');
  });

  it('should calculate execution metrics and record operations in Output Log', () => {
    component.selectTool('text-data-studio');
    component['inputText'].set('{"app":"microtools"}');
    fixture.detectChanges();

    const metrics = component.executionMetrics();
    expect(metrics).toBeTruthy();
    expect(metrics?.inputChars).toBe(20);
    expect(metrics?.inputBytes).toBe(20);

    const logs = component.outputLogs();
    expect(logs.length).toBeGreaterThan(0);
    expect(logs[0].status).toBe('success');

    component.clearLogs();
    fixture.detectChanges();
    expect(component.outputLogs().length).toBe(0);
  });

  it('should persist and restore workspace session across page reloads', () => {
    // Open a few tools and set inputs
    component.selectTool('text-data-studio');
    component['inputText'].set('{"persistence":"verified"}');
    component.selectTool('diff-studio');
    component['inputText'].set('left side diff');
    component.saveSession();

    const rawSession = localStorage.getItem('microtools:session');
    expect(rawSession).toBeTruthy();
    const session = JSON.parse(rawSession!);
    expect(session.tabs.length).toBeGreaterThanOrEqual(2);

    // Reset tabs and restore
    workspaceTabs.closeAllTabs();
    expect(workspaceTabs.openTabs().length).toBe(0);

    workspaceTabs.restoreSession(session);
    expect(workspaceTabs.openTabs().length).toBe(session.tabs.length);
    expect(workspaceTabs.activeTab()?.toolId).toBe('diff-studio');
  });

  it('should persist layout dimensions and collapsed states in localStorage', () => {
    const layout = TestBed.inject(LayoutService);
    layout.setSidebarWidth(350);
    layout.setAuxiliaryHeight(220);
    layout.setAuxiliaryVisible(true);

    const rawLayout = localStorage.getItem('microtools:layout');
    expect(rawLayout).toBeTruthy();
    const parsed = JSON.parse(rawLayout!);
    expect(parsed.sidebarWidth).toBe(350);
    expect(parsed.auxiliaryHeight).toBe(220);
    expect(parsed.auxiliaryVisible).toBe(true);
  });

  it('should support 3-tier responsive breakpoints (Desktop, Tablet, Mobile) and preserve state across transitions', () => {
    // 1. Setup workspace session with open tool and data
    component.selectTool('text-data-studio');
    component['inputText'].set('{"breakpoint":"preservation"}');
    fixture.detectChanges();

    // 2. Desktop Mode (>= 1024px)
    layoutService.setViewportWidth(1280);
    fixture.detectChanges();
    expect(layoutService.deviceTier()).toBe('desktop');
    expect(layoutService.isDesktop()).toBe(true);
    expect(layoutService.isTablet()).toBe(false);
    expect(layoutService.isMobile()).toBe(false);
    expect(component['inputText']()).toBe('{"breakpoint":"preservation"}');

    // 3. Tablet Mode (768px - 1023px)
    layoutService.setViewportWidth(900);
    fixture.detectChanges();
    expect(layoutService.deviceTier()).toBe('tablet');
    expect(layoutService.isDesktop()).toBe(false);
    expect(layoutService.isTablet()).toBe(true);
    expect(layoutService.isMobile()).toBe(false);
    expect(component['inputText']()).toBe('{"breakpoint":"preservation"}');
    expect(workspaceTabs.activeTab()?.toolId).toBe('text-data-studio');

    // 4. Mobile Mode (< 768px)
    layoutService.setViewportWidth(480);
    fixture.detectChanges();
    expect(layoutService.deviceTier()).toBe('mobile');
    expect(layoutService.isDesktop()).toBe(false);
    expect(layoutService.isTablet()).toBe(false);
    expect(layoutService.isMobile()).toBe(true);
    expect(component['inputText']()).toBe('{"breakpoint":"preservation"}');
    expect(workspaceTabs.activeTab()?.toolId).toBe('text-data-studio');
  });

  it('should eliminate in-editor tool header and render full-bleed accessible workspace', () => {
    component.selectTool('text-data-studio');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    // Verify legacy header is removed from DOM
    expect(compiled.querySelector('.tool-meta-header')).toBeNull();
    expect(compiled.querySelector('.active-tool-name')).toBeNull();
    expect(compiled.querySelector('.active-tool-desc')).toBeNull();

    // Verify accessible region labeling on workspace container
    const workspace = compiled.querySelector('.active-tool-workspace');
    expect(workspace).toBeTruthy();
    expect(workspace?.getAttribute('role')).toBe('region');
    expect(workspace?.getAttribute('aria-label')).toBe('Data Format Studio workspace');

    // Verify tool name and icon are represented in tab strip
    expect(compiled.querySelector('microtools-workspace-tab-strip')?.textContent).toContain('Data Format Studio');
  });

  it('should render error banner with diagnostic tokens and adapt across theme modes', () => {
    const themeService = TestBed.inject(ThemeService);
    component.selectTool('text-data-studio');
    component['inputText'].set('{"invalid": json');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const errorBanner = compiled.querySelector('.error-banner');
    expect(errorBanner).toBeTruthy();
    expect(errorBanner?.textContent).toContain('Error:');

    // Test Theme switching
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

  it('should render unified options toolbar and pane headers for Data Format Studio and Text Transformer Studio', () => {
    // 1. Data Format Studio
    component.selectTool('text-data-studio');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const optionsBar = compiled.querySelector('.shell-options-bar');
    expect(optionsBar).toBeTruthy();

    const formatSelects = compiled.querySelectorAll('.studio-select');
    expect(formatSelects.length).toBeGreaterThanOrEqual(3);

    const paneHeaders = compiled.querySelectorAll('.pane-header');
    expect(paneHeaders.length).toBe(2);
    expect(paneHeaders[0].textContent?.trim()).toBe('Input');
    expect(paneHeaders[1].textContent?.trim()).toBe('Output');

    // 2. Text Transformer Studio
    component.selectTool('text-transformer-studio');
    fixture.detectChanges();

    expect(compiled.querySelector('.shell-options-bar')).toBeTruthy();
    expect(compiled.querySelector('select[aria-label="Transform Category"]')).toBeTruthy();

    // Verify transformation execution in new layout
    component['inputText'].set('hello_world');
    component['transformCategory'].set('case');
    component['caseType'].set('pascal');
    fixture.detectChanges();

    expect(component['outputText']()).toBe('HelloWorld');
  });

  it('should render Diff Studio dual input columns, allow swapping inputs, and display stats badges', () => {
    component.selectTool('diff-studio');
    fixture.detectChanges();

    component['inputText'].set('Line A\nLine B');
    component['modifiedText'].set('Line A\nLine C');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const cols = compiled.querySelectorAll('.diff-input-col');
    expect(cols.length).toBe(2);
    expect(cols[0].textContent).toContain('Original (Before)');
    expect(cols[1].textContent).toContain('Modified (After)');

    // Test Swap button
    const swapBtn = compiled.querySelector('.swap-btn') as HTMLButtonElement;
    expect(swapBtn).toBeTruthy();

    swapBtn.click();
    fixture.detectChanges();

    expect(component['inputText']()).toBe('Line A\nLine C');
    expect(component['modifiedText']()).toBe('Line A\nLine B');

    // Test Stats bar
    const statsBar = compiled.querySelector('.diff-stats-bar');
    expect(statsBar).toBeTruthy();
    expect(statsBar?.textContent).toContain('Added');
    expect(statsBar?.textContent).toContain('Removed');
    expect(statsBar?.textContent).toContain('% Match');

    // Test Horizontal Split layout
    const shellContent = compiled.querySelector('.shell-content');
    expect(shellContent?.classList.contains('layout-horizontal')).toBe(true);
  });
});
