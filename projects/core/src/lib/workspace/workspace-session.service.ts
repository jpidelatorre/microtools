import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { MicrotoolDefinition, resolveInputRole } from '@microtools/plugin-sdk';
import { AuxiliaryPanelService } from '../auxiliary/auxiliary-panel.service';
import { ToolExecutionRun, ToolExecutionService } from '../execution/tool-execution.service';
import { MicroUrlService } from '../micro-url.service';
import { StorageService } from '../storage.service';
import { ToolRegistryService } from '../tool-registry.service';
import { TabStateRegistryService } from './tab-state-registry.service';
import { SystemViewType, WorkspaceTab, getSystemViewType, isSystemTab } from './workspace-tab';
import { WorkspaceTabService } from './workspace-tab.service';

const SESSION_STORAGE_KEY = 'microtools:session';
const HISTORY_DEBOUNCE_MS = 500;
const TAB_STATE_DEBOUNCE_MS = 300;
const MICRO_URL_WARN_BYTES = 8 * 1024;
const SHARE_COPIED_DURATION_MS = 2000;

const SYSTEM_VIEW_META: Record<SystemViewType, { title: string; icon: string }> = {
  settings: { title: 'Settings', icon: '⚙️' },
  shortcuts: { title: 'Keyboard Shortcuts', icon: '⌨️' },
  docs: { title: 'Documentation', icon: '📖' },
  about: { title: 'About Microtools', icon: '⚡' },
};

@Injectable({
  providedIn: 'root',
})
export class WorkspaceSessionService {
  private readonly workspaceTabs = inject(WorkspaceTabService);
  private readonly tabStateRegistry = inject(TabStateRegistryService);
  private readonly toolRegistry = inject(ToolRegistryService);
  private readonly toolExecution = inject(ToolExecutionService);
  private readonly microUrl = inject(MicroUrlService);
  private readonly storage = inject(StorageService);
  private readonly auxiliary = inject(AuxiliaryPanelService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly textEncoder = new TextEncoder();
  private readonly defaultEditorMode: 'monaco' | 'plain' = isPlatformBrowser(this.platformId)
    ? 'monaco'
    : 'plain';

  private readonly _shareCopied = signal<boolean>(false);
  private readonly _activeEditorMode = signal<'monaco' | 'plain'>(this.defaultEditorMode);
  private historyTimer: ReturnType<typeof setTimeout> | null = null;
  private tabStateTimer: ReturnType<typeof setTimeout> | null = null;
  private shareCopiedTimer: ReturnType<typeof setTimeout> | null = null;

  readonly openTabs = this.workspaceTabs.openTabs;
  readonly activeTabId = this.workspaceTabs.activeTabId;
  readonly activeTab = this.workspaceTabs.activeTab;
  readonly shareCopied = this._shareCopied.asReadonly();
  readonly activeEditorMode = this._activeEditorMode.asReadonly();

  readonly activeTool = computed<MicrotoolDefinition | null>(() => {
    const tab = this.activeTab();
    if (!tab || isSystemTab(tab.toolId)) return null;
    return this.toolRegistry.getTool(tab.toolId) ?? null;
  });

  readonly activeSystemView = computed<SystemViewType | null>(() => {
    const tab = this.activeTab();
    return tab ? getSystemViewType(tab.toolId) : null;
  });

  constructor() {
    const unsubscribe = this.toolExecution.onRunComplete((run) => {
      this.scheduleHistorySave(run);
      this.scheduleTabStateSave(run);
    });
    const unsubscribeLang = this.toolExecution.onLanguageChange((selectedLanguage) => {
      const activeTab = this.workspaceTabs.activeTab();
      if (!activeTab || isSystemTab(activeTab.toolId)) return;
      this.tabStateRegistry.saveTabSnapshot(activeTab.id, {
        toolId: activeTab.toolId,
        selectedLanguage,
      });
      this.scheduleTabStateSave({
        toolId: activeTab.toolId,
        values: this.toolExecution.getSnapshot(),
      });
    });

    this.destroyRef.onDestroy(() => {
      unsubscribe();
      unsubscribeLang();
      if (this.historyTimer !== null) {
        clearTimeout(this.historyTimer);
        this.historyTimer = null;
      }
      if (this.tabStateTimer !== null) {
        clearTimeout(this.tabStateTimer);
        this.tabStateTimer = null;
      }
      if (this.shareCopiedTimer !== null) {
        clearTimeout(this.shareCopiedTimer);
        this.shareCopiedTimer = null;
      }
    });
  }

  setActiveEditorMode(mode: 'monaco' | 'plain'): void {
    this._activeEditorMode.set(mode);
    const activeTab = this.workspaceTabs.activeTab();
    if (activeTab && !isSystemTab(activeTab.toolId)) {
      this.tabStateRegistry.saveTabSnapshot(activeTab.id, {
        toolId: activeTab.toolId,
        editorMode: mode,
      });
    }
  }

  toggleActiveEditorMode(): void {
    this.setActiveEditorMode(this._activeEditorMode() === 'monaco' ? 'plain' : 'monaco');
  }

  selectTool(
    toolId: string,
    initialValues?: Record<string, unknown>,
    options?: { forceNew?: boolean; selectedLanguage?: string }
  ): void {
    const tool = this.toolRegistry.getTool(toolId);
    if (!tool) return;

    const prevActiveId = this.workspaceTabs.activeTabId();
    this.saveActiveTabSnapshot();

    const tab = this.workspaceTabs.openTab(
      toolId,
      { title: tool.name, icon: tool.icon },
      { forceNew: options?.forceNew }
    );
    if (initialValues !== undefined || options?.selectedLanguage !== undefined) {
      this.tabStateRegistry.saveTabSnapshot(tab.id, {
        toolId,
        ...(initialValues !== undefined ? { values: initialValues } : {}),
        ...(options?.selectedLanguage !== undefined
          ? { selectedLanguage: options.selectedLanguage }
          : {}),
      });
    }

    if (
      prevActiveId !== tab.id ||
      initialValues !== undefined ||
      options?.selectedLanguage !== undefined ||
      this.toolExecution.activeTool()?.id !== toolId
    ) {
      this.loadTabIntoExecution(tab.id);
    }

    this.saveSession();
  }

  openSystemView(view: SystemViewType): void {
    const meta = SYSTEM_VIEW_META[view];
    this.saveActiveTabSnapshot();
    this.workspaceTabs.openTab(`system:${view}`, meta);
    this.toolExecution.loadTool(null);
    this.saveSession();
  }

  activateTab(tabId: string): void {
    if (tabId === this.workspaceTabs.activeTabId()) return;
    const exists = this.workspaceTabs.openTabs().some((t) => t.id === tabId);
    if (!exists) return;

    this.saveActiveTabSnapshot();
    this.workspaceTabs.activateTab(tabId);
    this.loadTabIntoExecution(tabId);
    this.saveSession();
  }

  closeTab(tabId: string): void {
    const wasActive = this.workspaceTabs.activeTabId() === tabId;
    if (wasActive && this.tabStateTimer !== null) {
      clearTimeout(this.tabStateTimer);
      this.tabStateTimer = null;
    }
    this.tabStateRegistry.clearTabState(tabId);
    void this.storage.deleteTabState(tabId);
    this.workspaceTabs.closeTab(tabId);
    if (wasActive) {
      this.loadTabIntoExecution(this.workspaceTabs.activeTabId());
    }
    this.saveSession();
  }

  closeOtherTabs(tabId: string): void {
    const toRemove = this.workspaceTabs
      .openTabs()
      .filter((t) => !t.isPinned && t.id !== tabId);
    this.closeTabsAndReload(toRemove, () => this.workspaceTabs.closeOtherTabs(tabId));
  }

  closeTabsToRight(tabId: string): void {
    const currentTabs = this.workspaceTabs.openTabs();
    const idx = currentTabs.findIndex((t) => t.id === tabId);
    const toRemove = idx === -1 ? [] : currentTabs.filter((t, i) => i > idx && !t.isPinned);
    this.closeTabsAndReload(toRemove, () => this.workspaceTabs.closeTabsToRight(tabId));
  }

  closeAllTabs(): void {
    this.closeTabsAndReload(this.workspaceTabs.unpinnedTabs(), () =>
      this.workspaceTabs.closeAllTabs()
    );
  }

  private closeTabsAndReload(tabsToClear: WorkspaceTab[], applyClose: () => void): void {
    this.saveActiveTabSnapshot();
    const removedIds: string[] = [];
    for (const tab of tabsToClear) {
      this.tabStateRegistry.clearTabState(tab.id);
      removedIds.push(tab.id);
    }
    if (removedIds.length > 0) {
      void this.storage.deleteTabStates(removedIds);
    }

    const prevActiveId = this.workspaceTabs.activeTabId();
    applyClose();
    const nextActiveId = this.workspaceTabs.activeTabId();
    if (prevActiveId !== nextActiveId) {
      this.loadTabIntoExecution(nextActiveId);
    }
    this.saveSession();
  }

  duplicateTab(tabId: string): void {
    this.saveActiveTabSnapshot();
    const current = this.tabStateRegistry.getTabState(tabId);
    const duplicated = this.workspaceTabs.duplicateTab(tabId);
    if (!duplicated) return;

    if (current) {
      this.tabStateRegistry.saveTabSnapshot(duplicated.id, {
        ...current,
        tabId: duplicated.id,
        values: current.values ? { ...current.values } : {},
      });
    }

    this.loadTabIntoExecution(duplicated.id);
    this.saveSession();
  }

  togglePinTab(tabId: string): void {
    this.workspaceTabs.togglePin(tabId);
    this.saveSession();
  }

  async restoreOnStartup(hash?: string, defaultToolId = 'text-data-studio'): Promise<void> {
    if (hash) {
      const restored = this.microUrl.restoreFromHash(hash);
      if (restored) {
        const tool = this.toolRegistry.getTool(restored.toolId);
        if (tool) {
          const normalized = this.microUrl.normalizeInputsForTool(tool, restored);
          const selectedLanguage = this.microUrl.extractLanguageForTool(tool, restored);
          this.selectTool(tool.id, normalized, { selectedLanguage });
          return;
        }
      }
      if (this.microUrl.hasSharePayload(hash)) {
        const msg =
          'Failed to decompress or parse the incoming Micro-URL state payload; falling back to saved session or default tool.';
        console.warn(msg);
        this.auxiliary.logMessage({
          toolId: 'workspace',
          operation: 'Micro-URL Restore Warning',
          status: 'warning',
          details: msg,
        });
      }
    }

    if (typeof localStorage !== 'undefined') {
      try {
        const rawSession = localStorage.getItem(SESSION_STORAGE_KEY);
        if (rawSession) {
          const session = JSON.parse(rawSession);
          if (session && Array.isArray(session.tabs) && session.tabs.length > 0) {
            const persistedStates = await this.storage.getAllTabStates();
            const openTabIds = new Set(
              (session.tabs as WorkspaceTab[]).map((t) => t.id)
            );
            for (const state of persistedStates) {
              if (openTabIds.has(state.tabId) && !this.tabStateRegistry.getTabState(state.tabId)) {
                this.tabStateRegistry.saveTabSnapshot(state.tabId, {
                  toolId: state.toolId,
                  values: state.values,
                  selectedLanguage: state.selectedLanguage,
                });
              }
            }

            this.workspaceTabs.restoreSession(session);
            const targetId = session.activeTabId ?? session.tabs[0]?.id ?? null;
            if (targetId && this.workspaceTabs.activeTabId() !== targetId) {
              this.workspaceTabs.activateTab(targetId);
            }
            this.loadTabIntoExecution(this.workspaceTabs.activeTabId());
            return;
          }
        }
      } catch (e) {
        console.warn('Failed to load session from localStorage:', e);
      }
    }

    this.selectTool(defaultToolId);
  }

  async shareActiveToolState(): Promise<boolean> {
    const tool = this.activeTool();
    if (!tool) return false;

    const shareUrl = this.microUrl.createShareUrl({
      toolId: tool.id,
      inputs: this.toolExecution.getSnapshot(),
      language: this.toolExecution.selectedLanguage(),
    });

    const byteLength = this.textEncoder.encode(shareUrl).length;
    if (byteLength > MICRO_URL_WARN_BYTES) {
      const msg = `Generated Micro-URL is ${(byteLength / 1024).toFixed(1)} KB (exceeds 8 KB limit) and may be truncated by some browsers or messaging apps.`;
      console.warn(msg);
      this.auxiliary.logMessage({
        toolId: tool.id,
        operation: 'Micro-URL Warning',
        status: 'warning',
        details: msg,
      });
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        this._shareCopied.set(true);
        if (this.shareCopiedTimer !== null) {
          clearTimeout(this.shareCopiedTimer);
        }
        this.shareCopiedTimer = setTimeout(() => {
          this.shareCopiedTimer = null;
          this._shareCopied.set(false);
        }, SHARE_COPIED_DURATION_MS);
        return true;
      } catch (e) {
        console.warn('Clipboard write failed:', e);
      }
    }

    return false;
  }

  saveSession(): void {
    this.saveActiveTabSnapshot();
    if (typeof localStorage === 'undefined') return;
    try {
      const session = {
        tabs: this.workspaceTabs.openTabs(),
        activeTabId: this.workspaceTabs.activeTabId(),
      };
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } catch (e) {
      console.warn('Failed to save session to localStorage:', e);
    }
  }

  private saveActiveTabSnapshot(): void {
    const currentTab = this.workspaceTabs.activeTab();
    if (!currentTab || isSystemTab(currentTab.toolId)) return;

    const viewState = this.tabStateRegistry.captureActiveViewState();
    this.tabStateRegistry.saveTabSnapshot(currentTab.id, {
      toolId: currentTab.toolId,
      values: this.toolExecution.getSnapshot(),
      selectedLanguage: this.toolExecution.selectedLanguage(),
      editorMode: this._activeEditorMode(),
      ...(viewState ?? {}),
    });
  }

  private loadTabIntoExecution(tabId: string | null): void {
    if (!tabId) {
      this._activeEditorMode.set(this.defaultEditorMode);
      this.toolExecution.loadTool(null);
      return;
    }

    const tab = this.workspaceTabs.openTabs().find((t) => t.id === tabId);
    if (!tab || isSystemTab(tab.toolId)) {
      this._activeEditorMode.set(this.defaultEditorMode);
      this.toolExecution.loadTool(null);
      return;
    }

    const tool = this.toolRegistry.getTool(tab.toolId);
    if (!tool) {
      this._activeEditorMode.set(this.defaultEditorMode);
      this.toolExecution.loadTool(null);
      return;
    }

    const savedState = this.tabStateRegistry.getTabState(tab.id);
    this._activeEditorMode.set(savedState?.editorMode ?? this.defaultEditorMode);
    this.toolExecution.loadTool(tool, savedState?.values, savedState?.selectedLanguage);
  }

  private scheduleHistorySave(run: ToolExecutionRun): void {
    const tool = this.toolRegistry.getTool(run.toolId);
    if (!tool) return;

    const hasPrimaryContent = tool.inputs.some((param) => {
      const role = resolveInputRole(param, tool.inputs, tool.workspaceType);
      if (role !== 'primary' && role !== 'secondary') return false;
      const val = run.values[param.id];
      return typeof val === 'string'
        ? val.length > 0
        : val !== undefined && val !== null && val !== '';
    });

    if (!hasPrimaryContent) return;

    if (this.historyTimer !== null) {
      clearTimeout(this.historyTimer);
    }
    this.historyTimer = setTimeout(() => {
      this.historyTimer = null;
      void this.storage.saveToolHistory({
        toolId: run.toolId,
        inputs: run.values,
      });
    }, HISTORY_DEBOUNCE_MS);
  }

  private scheduleTabStateSave(run: Pick<ToolExecutionRun, 'toolId' | 'values'>): void {
    const activeTab = this.workspaceTabs.activeTab();
    if (!activeTab || isSystemTab(activeTab.toolId) || activeTab.toolId !== run.toolId) {
      return;
    }

    const tabId = activeTab.id;
    const toolId = activeTab.toolId;
    const values = { ...run.values };
    const selectedLanguage = this.toolExecution.selectedLanguage();

    if (this.tabStateTimer !== null) {
      clearTimeout(this.tabStateTimer);
    }
    this.tabStateTimer = setTimeout(() => {
      this.tabStateTimer = null;
      void this.persistTabState(tabId, toolId, values, selectedLanguage);
    }, TAB_STATE_DEBOUNCE_MS);
  }

  private async persistTabState(
    tabId: string,
    toolId: string,
    values: Record<string, unknown>,
    selectedLanguage?: string
  ): Promise<void> {
    const result = await this.storage.saveTabState({
      tabId,
      toolId,
      values,
      ...(selectedLanguage && selectedLanguage !== 'auto' ? { selectedLanguage } : {}),
    });
    if (!result.saved && result.reason === 'exceeds-limit') {
      const sizeMb = ((result.byteSize ?? 0) / (1024 * 1024)).toFixed(2);
      this.auxiliary.logMessage({
        toolId,
        operation: 'Local State Persistence Warning',
        status: 'warning',
        details: `Tab "${tabId}" payload (${sizeMb} MB) exceeds the 2 MB per-tab IndexedDB persistence limit and was not saved.`,
      });
    }
  }
}
