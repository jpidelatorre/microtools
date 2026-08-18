import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import {
  ActionCatalogService,
  CommandPaletteService,
  HotkeyRegistryService,
  LayoutService,
  MicroUrlService,
  NetworkStatusService,
  SidebarView,
  StorageService,
  ThemeService,
  ToolRegistryService,
  WorkspaceTab,
  WorkspaceTabService,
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
  CommandPalette,
  IdeShell,
  MonacoDiffComponent,
  MonacoEditorComponent,
  OfflineIndicator,
  Settings,
  Shell,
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
    ActivityBar,
    ToolExplorer,
    CommandPalette,
    WorkspaceTabStrip,
    WorkspaceWelcome,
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

  protected readonly tools = this.registry.allTools;
  protected readonly commands = this.actionCatalog.allCommands;

  /** Pinned favorite tool IDs */
  protected readonly pinnedTools = signal<string[]>([]);

  /** Active selected tool derived from active workspace tab */
  readonly activeTool = computed<MicrotoolDefinition | null>(() => {
    const tab = this.workspaceTabs.activeTab();
    if (!tab) return null;
    return this.registry.getTool(tab.toolId) ?? null;
  });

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
        title: 'Keyboard Shortcuts Cheat Sheet',
        category: 'Help',
        defaultHotkey: '?',
        scope: 'global',
        handler: () => this.commandPalette.openShortcuts(),
      },
      {
        id: 'workbench.action.closeActiveTab',
        title: 'Close Active Tab',
        category: 'View',
        defaultHotkey: 'Mod+W',
        scope: 'global',
        handler: () => {
          const activeId = this.workspaceTabs.activeTabId();
          if (activeId) {
            this.workspaceTabs.closeTab(activeId);
          }
        },
      },
    ]);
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
    // Default to dataFormatStudio
    this.selectTool(dataFormatStudio.id);
  }

  selectTool(toolId: string): void {
    const found = this.registry.getTool(toolId);
    if (found) {
      this.workspaceTabs.openTab(toolId, { title: found.name, icon: found.icon });
      const defaultVal = found.inputs[0]?.defaultValue;
      if (typeof defaultVal === 'string' && !this.inputText()) {
        this.inputText.set(defaultVal);
      }
      const secondVal = found.inputs[1]?.defaultValue;
      if (typeof secondVal === 'string' && !this.modifiedText()) {
        this.modifiedText.set(secondVal);
      }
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
    this.isSettingsOpen.set(true);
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
}
