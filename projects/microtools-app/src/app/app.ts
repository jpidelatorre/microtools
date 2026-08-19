import { Component, computed, effect, inject, OnInit, signal, untracked } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import {
  ActionCatalogService,
  AuxiliaryTab,
  CommandPaletteService,
  DiagnosticProblem,
  ExecutionMetric,
  HotkeyRegistryService,
  LayoutService,
  MenuGroup,
  MenuItem,
  MicroUrlService,
  NetworkStatusService,
  OutputLogEntry,
  SidebarView,
  StorageService,
  SystemViewType,
  TabStateRegistryService,
  ThemeService,
  ToolRegistryService,
  WorkspaceTab,
  WorkspaceTabService,
  getSystemViewType,
  getToolIcon,
  isSystemTab,
} from '@microtools/core';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import {
  CaseType,
  CodecDirection,
  CodecType,
  dataFormatStudio,
  DataOperation,
  detectFormat,
  diffStudio,
  DiffStudioStats,
  FormatType,
  SourceFormatOption,
  textTransformerStudio,
  tracerTool,
  TransformCategory,
} from '@microtools/tools';
import {
  ActivityBar,
  AuxiliaryPanel,
  CommandPalette,
  IdeShell,
  MenuBar,
  MonacoDiffComponent,
  MonacoEditorComponent,
  OfflineIndicator,
  Settings,
  Shell,
  SystemView,
  ToolExplorer,
  TreeView,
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
    Shell,
    MonacoEditorComponent,
    MonacoDiffComponent,
    Settings,
    TreeView,
    OfflineIndicator,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  protected readonly title = signal('Microtools');
  protected readonly registry = inject(ToolRegistryService);
  protected readonly storage = inject(StorageService);
  protected readonly microUrl = inject(MicroUrlService);
  protected readonly theme = inject(ThemeService);
  protected readonly network = inject(NetworkStatusService);
  protected readonly layout = inject(LayoutService);
  protected readonly actionCatalog = inject(ActionCatalogService);
  protected readonly hotkeyRegistry = inject(HotkeyRegistryService);
  protected readonly commandPalette = inject(CommandPaletteService);
  protected readonly workspaceTabs = inject(WorkspaceTabService);
  protected readonly tabStateRegistry = inject(TabStateRegistryService);

  getToolIcon = getToolIcon;
  private previousActiveTabId: string | null = null;

  protected readonly tools = this.registry.allTools;
  protected readonly commands = this.actionCatalog.allCommands;

  /** Pinned favorite tool IDs */
  protected readonly pinnedTools = signal<string[]>([]);

  /** Active selected tool derived from active workspace tab (null if system tab or closed) */
  readonly activeTool = computed<MicrotoolDefinition | null>(() => {
    const tab = this.workspaceTabs.activeTab();
    if (!tab || isSystemTab(tab.toolId)) return null;
    return this.registry.getTool(tab.toolId) ?? null;
  });

  /** Active system view type (null if tool tab or closed) */
  readonly activeSystemView = computed<SystemViewType | null>(() => {
    const tab = this.workspaceTabs.activeTab();
    return tab ? getSystemViewType(tab.toolId) : null;
  });

  /** Top desktop and mobile menu bar structure */
  readonly menus = computed<MenuGroup[]>(() => [
    {
      id: 'file',
      label: 'File',
      items: [
        {
          id: 'file.quickOpen',
          label: 'Quick Open / New Tab...',
          hotkey: 'Mod+P',
          handler: () => this.commandPalette.open(''),
        },
        {
          id: 'file.closeTab',
          label: 'Close Tab',
          hotkey: 'Mod+W',
          isEnabled: () => this.workspaceTabs.activeTab() !== null,
          handler: () => {
            const id = this.workspaceTabs.activeTabId();
            if (id) this.onCloseTab(id);
          },
        },
        {
          id: 'file.closeAll',
          label: 'Close All Tabs',
          isEnabled: () => this.workspaceTabs.openTabs().length > 0,
          handler: () => this.onCloseAllTabs(),
        },
        { id: 'file.div1', label: '', isDivider: true },
        {
          id: 'file.share',
          label: 'Share via Micro-URL',
          handler: () => this.shareToolState(),
        },
        { id: 'file.div2', label: '', isDivider: true },
        {
          id: 'file.settings',
          label: 'Settings',
          hotkey: 'Mod+,',
          handler: () => this.openSettings(),
        },
      ],
    },
    {
      id: 'edit',
      label: 'Edit',
      items: [
        {
          id: 'edit.clear',
          label: 'Clear Input',
          isEnabled: () => this.inputText().length > 0,
          handler: () => {
            this.inputText.set('');
          },
        },
      ],
    },
    {
      id: 'tools',
      label: 'Tools',
      items: this.tools().map((tool) => ({
        id: `tool.${tool.id}`,
        label: tool.name,
        icon: tool.icon,
        handler: () => this.selectTool(tool.id),
      })),
    },
    {
      id: 'view',
      label: 'View',
      items: [
        {
          id: 'view.toggleSidebar',
          label: 'Toggle Primary Side Bar',
          hotkey: 'Mod+B',
          handler: () => this.layout.toggleSidebarCollapse(),
        },
        {
          id: 'view.toggleAuxiliary',
          label: 'Toggle Auxiliary Panel',
          hotkey: 'Mod+J',
          handler: () => this.layout.toggleAuxiliary(),
        },
        { id: 'view.div1', label: '', isDivider: true },
        {
          id: 'view.commands',
          label: 'Command Palette...',
          hotkey: 'Mod+Shift+P',
          handler: () => this.commandPalette.openCommands(),
        },
        {
          id: 'view.quickOpen',
          label: 'Quick Open Tools...',
          hotkey: 'Mod+P',
          handler: () => this.commandPalette.open(''),
        },
        { id: 'view.div2', label: '', isDivider: true },
        {
          id: 'view.resetLayout',
          label: 'Reset View Layout',
          handler: () => this.layout.resetLayout(),
        },
      ],
    },
    {
      id: 'help',
      label: 'Help',
      items: [
        {
          id: 'help.shortcuts',
          label: 'Keyboard Shortcuts Reference',
          hotkey: '?',
          handler: () => this.openShortcuts(),
        },
        {
          id: 'help.docs',
          label: 'Documentation & Guides',
          handler: () => this.openDocs(),
        },
        { id: 'help.div1', label: '', isDivider: true },
        {
          id: 'help.about',
          label: 'About Microtools IDE',
          handler: () => this.openAbout(),
        },
      ],
    },
  ]);

  /** User input signals */
  protected readonly inputText = signal<string>('');
  protected readonly modifiedText = signal<string>('');

  /** Data Studio specific options */
  protected readonly sourceFormat = signal<SourceFormatOption>('auto');
  protected readonly targetFormat = signal<FormatType>('json');
  protected readonly operation = signal<DataOperation>('format');
  protected readonly indentSize = signal<number>(2);

  /** Transformer Studio specific options */
  protected readonly transformCategory = signal<TransformCategory>('case');
  protected readonly caseType = signal<CaseType>('camel');
  protected readonly codecType = signal<CodecType>('base64');
  protected readonly codecDirection = signal<CodecDirection>('encode');

  /** Diff Studio specific options */
  protected readonly ignoreWhitespace = signal<boolean>(false);
  protected readonly ignoreCase = signal<boolean>(false);
  protected readonly trimLines = signal<boolean>(false);
  protected readonly ignoreEmptyLines = signal<boolean>(false);

  /** Settings dialog visibility */
  protected readonly isSettingsOpen = signal<boolean>(false);

  /** Copy URL share feedback */
  protected readonly shareCopied = signal<boolean>(false);

  /** Live detected format for Data Format Studio */
  protected readonly detectedFormat = computed<FormatType>(() => {
    return detectFormat(this.inputText());
  });

  /** Effective source format */
  protected readonly effectiveSourceFormat = computed<FormatType>(() => {
    const src = this.sourceFormat();
    return src === 'auto' ? this.detectedFormat() : src;
  });

  /** Active execution result */
  protected readonly executionResult = computed(() => {
    const tool = this.activeTool();
    const input = this.inputText();
    if (!tool) {
      return { output: '', parsedData: null, isValid: true, error: undefined };
    }

    try {
      if (tool.id === 'text-data-studio') {
        const res = tool.execute({
          sourceText: input,
          sourceFormat: this.sourceFormat(),
          targetFormat: this.targetFormat(),
          operation: this.operation(),
          indentSize: this.indentSize(),
        }) as {
          output: string;
          parsedData: unknown;
          detectedFormat?: FormatType;
          isValid: boolean;
          error?: string;
        };
        return res;
      }

      if (tool.id === 'text-transformer-studio') {
        const res = tool.execute({
          inputText: input,
          transformCategory: this.transformCategory(),
          caseType: this.caseType(),
          codecType: this.codecType(),
          codecDirection: this.codecDirection(),
        }) as {
          output: string;
          isValid: boolean;
          error?: string;
        };
        return {
          output: res.output,
          parsedData: null,
          isValid: res.isValid,
          error: res.error,
        };
      }

      if (tool.id === 'diff-studio') {
        const res = tool.execute({
          originalText: input,
          modifiedText: this.modifiedText(),
          ignoreWhitespace: this.ignoreWhitespace(),
          ignoreCase: this.ignoreCase(),
          trimLines: this.trimLines(),
          ignoreEmptyLines: this.ignoreEmptyLines(),
        }) as {
          original: string;
          modified: string;
          stats: DiffStudioStats;
          summary: string;
          isValid: boolean;
          error?: string;
        };
        return {
          output: res.summary,
          diffData: res,
          isValid: res.isValid,
          error: res.error,
        };
      }

      // Default generic tool runner (tracerTool etc.)
      const res = tool.execute({ input }) as Record<string, unknown>;
      return {
        output: JSON.stringify(res, null, 2),
        parsedData: res,
        isValid: true,
      };
    } catch (e: unknown) {
      return {
        output: '',
        parsedData: null,
        isValid: false,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  });

  protected readonly outputText = computed<string>(() => this.executionResult().output ?? '');
  protected readonly parsedData = computed<unknown>(() => (this.executionResult() as any).parsedData);
  protected readonly diffData = computed(() => (this.executionResult() as any).diffData);
  protected readonly hasError = computed<boolean>(() => !this.executionResult().isValid);
  protected readonly errorMessage = computed<string | undefined>(
    () => this.executionResult().error
  );

  /** Auxiliary Panel State */
  readonly activeAuxiliaryTab = signal<AuxiliaryTab>('problems');
  readonly outputLogs = signal<OutputLogEntry[]>([]);
  readonly lastExecutionDuration = signal<number>(0.4);

  /** Diagnostic syntax & parser problems */
  readonly diagnosticProblems = computed<DiagnosticProblem[]>(() => {
    const errorMsg = this.errorMessage();
    if (this.hasError() && errorMsg) {
      let line: number | undefined;
      let column: number | undefined;

      const lineMatch = errorMsg.match(/line\s+(\d+)/i) || errorMsg.match(/at\s+(\d+):(\d+)/i);
      const colMatch = errorMsg.match(/col(?:umn)?\s+(\d+)/i) || errorMsg.match(/position\s+(\d+)/i);
      if (lineMatch) line = parseInt(lineMatch[1], 10);
      if (colMatch) column = parseInt(colMatch[1], 10);

      return [
        {
          id: 'diag-problem',
          severity: 'error',
          message: errorMsg,
          source: this.activeTool()?.name ?? 'Workspace Parser',
          line,
          column,
        },
      ];
    }
    return [];
  });

  /** Execution metrics calculated for latest active tool payload */
  readonly executionMetrics = computed<ExecutionMetric | null>(() => {
    const tool = this.activeTool();
    if (!tool) return null;

    const input = this.inputText();
    const output = this.outputText();
    const inputBytes = new TextEncoder().encode(input).length;
    const outputBytes = new TextEncoder().encode(output).length;
    const inputLines = input ? input.split('\n').length : 0;
    const outputLines = output ? output.split('\n').length : 0;
    const changePercent = inputBytes > 0 ? ((outputBytes - inputBytes) / inputBytes) * 100 : 0;

    return {
      durationMs: this.lastExecutionDuration(),
      inputChars: input.length,
      inputLines,
      inputBytes,
      outputChars: output.length,
      outputLines,
      outputBytes,
      changePercent,
      timestamp: Date.now(),
    };
  });

  /** Input editor Monaco syntax language */
  protected readonly inputLanguage = computed<string>(() => {
    if (this.activeTool()?.id === 'text-data-studio') {
      const src = this.effectiveSourceFormat();
      return src === 'toml' ? 'ini' : src;
    }
    return 'plaintext';
  });

  /** Output editor Monaco syntax language */
  protected readonly outputLanguage = computed<string>(() => {
    if (this.activeTool()?.id === 'text-data-studio') {
      const tgt = this.targetFormat();
      return tgt === 'toml' ? 'ini' : tgt;
    }
    if (this.activeTool()?.id === 'text-transformer-studio') {
      return this.transformCategory() === 'jwt' ? 'json' : 'plaintext';
    }
    return 'json';
  });

  constructor() {
    // Synchronize per-tab isolated state on tab activation / switching
    effect(() => {
      const activeTabId = this.workspaceTabs.activeTabId();
      untracked(() => {
        if (this.previousActiveTabId && this.previousActiveTabId !== activeTabId) {
          this.saveCurrentTabState(this.previousActiveTabId);
        }
        if (activeTabId && activeTabId !== this.previousActiveTabId) {
          this.loadTabState(activeTabId);
        }
        this.previousActiveTabId = activeTabId;
      });
    });

    // Log tool operations to output log
    effect(() => {
      const tool = this.activeTool();
      const output = this.outputText();
      const hasErr = this.hasError();
      const err = this.errorMessage();

      if (tool && (output || hasErr)) {
        const entry: OutputLogEntry = {
          id: 'log-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
          timestamp: Date.now(),
          toolId: tool.id,
          operation: `${tool.name}`,
          status: hasErr ? 'error' : 'success',
          details: hasErr ? err : `${output.length} characters generated`,
        };
        this.outputLogs.update((current) => [entry, ...current].slice(0, 50));
      }
    });

    // Record tool history whenever input changes
    effect(() => {
      const tool = this.activeTool();
      const input = this.inputText();
      if (tool && input) {
        this.storage.saveToolHistory({
          toolId: tool.id,
          inputs: {
            input,
            modifiedText: this.modifiedText(),
            sourceFormat: this.sourceFormat(),
            targetFormat: this.targetFormat(),
            operation: this.operation(),
            transformCategory: this.transformCategory(),
            caseType: this.caseType(),
            codecType: this.codecType(),
            codecDirection: this.codecDirection(),
            ignoreWhitespace: this.ignoreWhitespace(),
            ignoreCase: this.ignoreCase(),
            trimLines: this.trimLines(),
            ignoreEmptyLines: this.ignoreEmptyLines(),
          },
        });
      }
    });

    // Persist workspace tabs session
    effect(() => {
      const tabs = this.workspaceTabs.openTabs();
      const activeId = this.workspaceTabs.activeTabId();
      this.saveSession();
    });
  }

  async ngOnInit(): Promise<void> {
    this.registry.registerTool(tracerTool);
    this.registry.registerTool(dataFormatStudio);
    this.registry.registerTool(textTransformerStudio);
    this.registry.registerTool(diffStudio);

    this.registerCoreCommands();
    this.restoreStateFromUrlOrDefaults();

    try {
      const settings = await this.storage.getSettings();
      if (settings.pinnedTools) {
        this.pinnedTools.set(settings.pinnedTools);
      }
    } catch (e) {
      console.warn('Could not load pinned tools from storage:', e);
    }
  }

  private registerCoreCommands(): void {
    this.actionCatalog.registerCommands([
      {
        id: 'workbench.action.toggleSidebar',
        title: 'Toggle Primary Side Bar',
        category: 'View',
        defaultHotkey: 'Mod+B',
        scope: 'global',
        handler: () => this.layout.toggleSidebarCollapse(),
      },
      {
        id: 'workbench.action.toggleAuxiliary',
        title: 'Toggle Auxiliary Panel',
        category: 'View',
        defaultHotkey: 'Mod+J',
        scope: 'global',
        handler: () => this.layout.toggleAuxiliary(),
      },
      {
        id: 'workbench.action.openSettings',
        title: 'Open Settings',
        category: 'Settings',
        defaultHotkey: 'Mod+,',
        scope: 'global',
        handler: () => this.openSettings(),
      },
      {
        id: 'workbench.action.quickOpen',
        title: 'Quick Open Tools',
        category: 'Tools',
        defaultHotkey: 'Mod+P',
        scope: 'global',
        handler: () => this.commandPalette.open(''),
      },
      {
        id: 'workbench.action.showCommands',
        title: 'Show All Commands',
        category: 'View',
        defaultHotkey: 'Mod+Shift+P',
        scope: 'global',
        handler: () => this.commandPalette.openCommands(),
      },
      {
        id: 'workbench.action.showShortcuts',
        title: 'Keyboard Shortcuts Reference',
        category: 'Help',
        defaultHotkey: '?',
        scope: 'global',
        handler: () => this.openShortcuts(),
      },
      {
        id: 'workbench.action.openDocs',
        title: 'Documentation & Feature Guides',
        category: 'Help',
        scope: 'global',
        handler: () => this.openDocs(),
      },
      {
        id: 'workbench.action.closeActiveTab',
        title: 'Close Active Tab',
        category: 'View',
        defaultHotkey: 'Mod+W',
        scope: 'global',
        isEnabled: () => this.workspaceTabs.activeTab() !== null,
        handler: () => {
          const activeId = this.workspaceTabs.activeTabId();
          if (activeId) {
            this.onCloseTab(activeId);
          }
        },
      },
      {
        id: 'workbench.action.closeAllTabs',
        title: 'Close All Tabs',
        category: 'View',
        scope: 'global',
        isEnabled: () => this.workspaceTabs.openTabs().length > 0,
        handler: () => this.onCloseAllTabs(),
      },
      {
        id: 'workbench.action.shareState',
        title: 'Share State via Micro-URL',
        category: 'Workspace',
        scope: 'global',
        handler: () => this.shareToolState(),
      },
      {
        id: 'workbench.action.clearInput',
        title: 'Clear Current Input',
        category: 'Workspace',
        scope: 'tool',
        isEnabled: () => this.inputText().length > 0,
        handler: () => this.inputText.set(''),
      },
      {
        id: 'workbench.action.resetLayout',
        title: 'Reset View Layout',
        category: 'View',
        scope: 'global',
        handler: () => this.layout.resetLayout(),
      },
      {
        id: 'workbench.action.about',
        title: 'About Microtools IDE',
        category: 'Help',
        scope: 'global',
        handler: () => this.openAbout(),
      },
    ]);
  }

  swapDiffInputs(): void {
    const currentOriginal = this.inputText();
    const currentModified = this.modifiedText();
    this.inputText.set(currentModified);
    this.modifiedText.set(currentOriginal);
  }

  private restoreStateFromUrlOrDefaults(): void {
    if (typeof window !== 'undefined' && window.location.hash) {
      const restored = this.microUrl.restoreFromHash(window.location.hash);
      if (restored) {
        this.selectTool(restored.toolId);
        const inputVal =
          restored.inputs['input'] ??
          restored.inputs['sourceText'] ??
          restored.inputs['inputText'] ??
          restored.inputs['originalText'];
        if (typeof inputVal === 'string') {
          this.inputText.set(inputVal);
        }
        if (typeof restored.inputs['modifiedText'] === 'string') {
          this.modifiedText.set(restored.inputs['modifiedText']);
        }
        if (restored.inputs['sourceFormat']) {
          this.sourceFormat.set(restored.inputs['sourceFormat'] as SourceFormatOption);
        }
        if (restored.inputs['targetFormat']) {
          this.targetFormat.set(restored.inputs['targetFormat'] as FormatType);
        }
        if (restored.inputs['operation']) {
          this.operation.set(restored.inputs['operation'] as DataOperation);
        }
        if (restored.inputs['transformCategory']) {
          this.transformCategory.set(restored.inputs['transformCategory'] as TransformCategory);
        }
        if (restored.inputs['caseType']) {
          this.caseType.set(restored.inputs['caseType'] as CaseType);
        }
        if (restored.inputs['codecType']) {
          this.codecType.set(restored.inputs['codecType'] as CodecType);
        }
        if (restored.inputs['codecDirection']) {
          this.codecDirection.set(restored.inputs['codecDirection'] as CodecDirection);
        }
        if (typeof restored.inputs['ignoreWhitespace'] === 'boolean') {
          this.ignoreWhitespace.set(restored.inputs['ignoreWhitespace']);
        }
        if (typeof restored.inputs['ignoreCase'] === 'boolean') {
          this.ignoreCase.set(restored.inputs['ignoreCase']);
        }
        if (typeof restored.inputs['trimLines'] === 'boolean') {
          this.trimLines.set(restored.inputs['trimLines']);
        }
        if (typeof restored.inputs['ignoreEmptyLines'] === 'boolean') {
          this.ignoreEmptyLines.set(restored.inputs['ignoreEmptyLines']);
        }
        return;
      }
    }

    // Try restoring saved session from localStorage
    if (typeof localStorage !== 'undefined') {
      try {
        const rawSession = localStorage.getItem('microtools:session');
        if (rawSession) {
          const session = JSON.parse(rawSession);
          if (session && Array.isArray(session.tabs) && session.tabs.length > 0) {
            this.workspaceTabs.restoreSession(session);
            if (session.activeTabId) {
              this.loadTabState(session.activeTabId);
            }
            return;
          }
        }
      } catch (e) {
        console.warn('Failed to load session from localStorage:', e);
      }
    }

    // Default to dataFormatStudio
    this.selectTool(dataFormatStudio.id);
  }

  selectTool(toolId: string): void {
    const found = this.registry.getTool(toolId);
    if (found) {
      this.workspaceTabs.openTab(toolId, { title: found.name, icon: found.icon });
    }
  }

  saveCurrentTabState(tabId: string): void {
    const tab = this.workspaceTabs.openTabs().find((t) => t.id === tabId);
    if (!tab) return;
    this.tabStateRegistry.saveTabSnapshot(tabId, {
      toolId: tab.toolId,
      inputText: this.inputText(),
      modifiedText: this.modifiedText(),
      options: {
        sourceFormat: this.sourceFormat(),
        targetFormat: this.targetFormat(),
        operation: this.operation(),
        indentSize: this.indentSize(),
        transformCategory: this.transformCategory(),
        caseType: this.caseType(),
        codecType: this.codecType(),
        codecDirection: this.codecDirection(),
        ignoreWhitespace: this.ignoreWhitespace(),
        ignoreCase: this.ignoreCase(),
        trimLines: this.trimLines(),
        ignoreEmptyLines: this.ignoreEmptyLines(),
      },
    });
  }

  loadTabState(tabId: string): void {
    const tab = this.workspaceTabs.openTabs().find((t) => t.id === tabId);
    if (!tab) return;

    const tool = this.registry.getTool(tab.toolId);
    const defaultInput = (tool?.inputs[0]?.defaultValue as string) ?? '';
    const defaultModified = (tool?.inputs[1]?.defaultValue as string) ?? '';

    const state = this.tabStateRegistry.getOrCreateTabState(tabId, tab.toolId, {
      inputText: defaultInput,
      modifiedText: defaultModified,
    });

    this.inputText.set(state.inputText);
    this.modifiedText.set(state.modifiedText);

    if (state.options) {
      if (state.options['sourceFormat']) this.sourceFormat.set(state.options['sourceFormat'] as SourceFormatOption);
      if (state.options['targetFormat']) this.targetFormat.set(state.options['targetFormat'] as FormatType);
      if (state.options['operation']) this.operation.set(state.options['operation'] as DataOperation);
      if (typeof state.options['indentSize'] === 'number') this.indentSize.set(state.options['indentSize']);
      if (state.options['transformCategory']) this.transformCategory.set(state.options['transformCategory'] as TransformCategory);
      if (state.options['caseType']) this.caseType.set(state.options['caseType'] as CaseType);
      if (state.options['codecType']) this.codecType.set(state.options['codecType'] as CodecType);
      if (state.options['codecDirection']) this.codecDirection.set(state.options['codecDirection'] as CodecDirection);
      if (typeof state.options['ignoreWhitespace'] === 'boolean') this.ignoreWhitespace.set(state.options['ignoreWhitespace']);
      if (typeof state.options['ignoreCase'] === 'boolean') this.ignoreCase.set(state.options['ignoreCase']);
      if (typeof state.options['trimLines'] === 'boolean') this.trimLines.set(state.options['trimLines']);
      if (typeof state.options['ignoreEmptyLines'] === 'boolean') this.ignoreEmptyLines.set(state.options['ignoreEmptyLines']);
    }
  }

  onCloseTab(tabId: string): void {
    this.tabStateRegistry.clearTabState(tabId);
    this.workspaceTabs.closeTab(tabId);
  }

  onCloseOtherTabs(tabId: string): void {
    const toRemove = this.workspaceTabs.openTabs().filter((t) => !t.isPinned && t.id !== tabId);
    for (const t of toRemove) {
      this.tabStateRegistry.clearTabState(t.id);
    }
    this.workspaceTabs.closeOtherTabs(tabId);
  }

  onCloseTabsToRight(tabId: string): void {
    const currentTabs = this.workspaceTabs.openTabs();
    const idx = currentTabs.findIndex((t) => t.id === tabId);
    if (idx !== -1) {
      const toRemove = currentTabs.filter((t, i) => i > idx && !t.isPinned);
      for (const t of toRemove) {
        this.tabStateRegistry.clearTabState(t.id);
      }
    }
    this.workspaceTabs.closeTabsToRight(tabId);
  }

  onCloseAllTabs(): void {
    const toRemove = this.workspaceTabs.unpinnedTabs();
    for (const t of toRemove) {
      this.tabStateRegistry.clearTabState(t.id);
    }
    this.workspaceTabs.closeAllTabs();
  }

  onDuplicateTab(tabId: string): void {
    const activeId = this.workspaceTabs.activeTabId();
    if (activeId === tabId) {
      this.saveCurrentTabState(tabId);
    }
    const current = this.tabStateRegistry.getTabState(tabId);
    const duplicated = this.workspaceTabs.duplicateTab(tabId);
    if (duplicated && current) {
      this.tabStateRegistry.saveTabSnapshot(duplicated.id, {
        ...current,
        tabId: duplicated.id,
      });
    }
  }

  onActivityBarToggle(view: string): void {
    if (view === 'settings') {
      this.openSettings();
      return;
    }
    this.layout.toggleSidebarView(view as SidebarView);
  }

  togglePinTool(toolId: string): void {
    const current = new Set(this.pinnedTools());
    if (current.has(toolId)) {
      current.delete(toolId);
    } else {
      current.add(toolId);
    }
    const updated = Array.from(current);
    this.pinnedTools.set(updated);
    this.storage.saveSettings({ pinnedTools: updated });
  }

  openSettings(): void {
    this.workspaceTabs.openTab('system:settings', { title: 'Settings', icon: '⚙️' });
  }

  openShortcuts(): void {
    this.workspaceTabs.openTab('system:shortcuts', { title: 'Keyboard Shortcuts', icon: '⌨️' });
  }

  openDocs(): void {
    this.workspaceTabs.openTab('system:docs', { title: 'Documentation', icon: '📖' });
  }

  openAbout(): void {
    this.workspaceTabs.openTab('system:about', { title: 'About Microtools', icon: '⚡' });
  }

  clearLogs(): void {
    this.outputLogs.set([]);
  }

  async shareToolState(): Promise<void> {
    const tool = this.activeTool();
    if (!tool) return;

    const shareUrl = this.microUrl.createShareUrl({
      toolId: tool.id,
      inputs: {
        input: this.inputText(),
        modifiedText: this.modifiedText(),
        sourceFormat: this.sourceFormat(),
        targetFormat: this.targetFormat(),
        operation: this.operation(),
        transformCategory: this.transformCategory(),
        caseType: this.caseType(),
        codecType: this.codecType(),
        codecDirection: this.codecDirection(),
        ignoreWhitespace: this.ignoreWhitespace(),
        ignoreCase: this.ignoreCase(),
        trimLines: this.trimLines(),
        ignoreEmptyLines: this.ignoreEmptyLines(),
      },
    });

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        this.shareCopied.set(true);
        setTimeout(() => this.shareCopied.set(false), 2000);
      } catch (e) {
        console.warn('Clipboard write failed:', e);
      }
    }
  }

  saveSession(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const activeTabId = this.workspaceTabs.activeTabId();
      if (activeTabId) {
        this.saveCurrentTabState(activeTabId);
      }
      const session = {
        tabs: this.workspaceTabs.openTabs(),
        activeTabId,
      };
      localStorage.setItem('microtools:session', JSON.stringify(session));
    } catch (e) {
      console.warn('Failed to save session to localStorage:', e);
    }
  }
}
