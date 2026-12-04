import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { MicrotoolDefinition, resolveInputRole } from '@microtools/plugin-sdk';
import { AuxiliaryPanelService } from '../auxiliary/auxiliary-panel.service';
import { ToolExecutionRun, ToolExecutionService } from '../execution/tool-execution.service';
import { MicroUrlService } from '../micro-url.service';
import { PersistedTabState, StorageService } from '../storage.service';
import { ToolRegistryService } from '../tool-registry.service';
import { TabStateRegistryService } from './tab-state-registry.service';
import { SystemViewType, WorkspaceTab, getSystemViewType, isSystemTab } from './workspace-tab';
import { WorkspaceTabService } from './workspace-tab.service';

const SESSION_STORAGE_KEY = 'microtools:session';
const TAB_STATE_DEBOUNCE_MS = 300;
const MICRO_URL_WARN_BYTES = 8 * 1024;
const SHARE_COPIED_DURATION_MS = 2000;

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
    a.localeCompare(b),
  );
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
}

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
  private readonly clearedFromRecentTabs = new Set<string>();
  private tabStateTimer: ReturnType<typeof setTimeout> | null = null;
  private shareCopiedTimer: ReturnType<typeof setTimeout> | null = null;

  readonly openTabs = this.workspaceTabs.openTabs;
  readonly openTabIds = computed<string[]>(() => this.openTabs().map((t) => t.id));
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

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        this.flushActiveTabState();
      }
    };
    const hasDocument = isPlatformBrowser(this.platformId) && typeof document !== 'undefined';
    if (hasDocument) {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }

    this.destroyRef.onDestroy(() => {
      unsubscribe();
      unsubscribeLang();
      if (hasDocument) {
        document.removeEventListener('visibilitychange', onVisibilityChange);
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
    const activeTab = this.workspaceTabs.activeTab();
    const viewState =
      mode === 'plain' && activeTab && !isSystemTab(activeTab.toolId)
        ? this.tabStateRegistry.captureActiveViewState()
        : null;
    this._activeEditorMode.set(mode);
    if (activeTab && !isSystemTab(activeTab.toolId)) {
      this.tabStateRegistry.saveTabSnapshot(activeTab.id, {
        toolId: activeTab.toolId,
        editorMode: mode,
        ...(viewState ?? {}),
      });
      this.flushActiveTabState(false);
    }
  }

  toggleActiveEditorMode(): void {
    this.setActiveEditorMode(this._activeEditorMode() === 'monaco' ? 'plain' : 'monaco');
  }

  selectTool(
    toolId: string,
    initialValues?: Record<string, unknown>,
    options?: { forceNew?: boolean; selectedLanguage?: string },
  ): void {
    const tool = this.toolRegistry.getTool(toolId);
    if (!tool) return;

    const prevActiveId = this.workspaceTabs.activeTabId();
    this.flushActiveTabState();

    const tab = this.workspaceTabs.openTab(
      toolId,
      { title: tool.name, icon: tool.icon },
      { forceNew: options?.forceNew },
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
    this.flushActiveTabState();
    this.workspaceTabs.openTab(`system:${view}`, meta);
    this.toolExecution.loadTool(null);
    this.saveSession();
  }

  activateTab(tabId: string): void {
    if (tabId === this.workspaceTabs.activeTabId()) return;
    const exists = this.workspaceTabs.openTabs().some((t) => t.id === tabId);
    if (!exists) return;

    this.flushActiveTabState();
    this.workspaceTabs.activateTab(tabId);
    this.loadTabIntoExecution(tabId);
    this.saveSession();
  }

  closeTab(tabId: string): void {
    const wasActive = this.workspaceTabs.activeTabId() === tabId;
    const closingTab = this.workspaceTabs.openTabs().find((t) => t.id === tabId);
    if (wasActive) {
      if (this.tabStateTimer !== null) {
        clearTimeout(this.tabStateTimer);
        this.tabStateTimer = null;
      }
      this.saveActiveTabSnapshot();
    }

    const closingState = this.tabStateRegistry.getTabState(tabId);
    if (closingTab && !isSystemTab(closingTab.toolId)) {
      const tool = this.toolRegistry.getTool(closingTab.toolId);
      const values = closingState?.values ?? {};
      const hasContent = tool ? this.hasPrimaryContent(tool, values) : false;
      const inRecent =
        !this.clearedFromRecentTabs.has(tabId) && (closingState?.inRecent ?? hasContent);

      if (inRecent && hasContent) {
        void this.persistTabState({
          tabId,
          toolId: closingTab.toolId,
          title: closingTab.title,
          values,
          selectedLanguage: closingState?.selectedLanguage,
          editorMode: closingState?.editorMode,
          editorViewState: closingState?.editorViewState,
          diffEditorViewState: closingState?.diffEditorViewState,
          inRecent: true,
        });
      } else {
        void this.storage.deleteTabState(tabId);
      }
    }

    this.tabStateRegistry.clearTabState(tabId);
    this.clearedFromRecentTabs.delete(tabId);
    this.workspaceTabs.closeTab(tabId);
    if (wasActive) {
      this.loadTabIntoExecution(this.workspaceTabs.activeTabId());
    }
    this.saveSession();
  }

  closeOtherTabs(tabId: string): void {
    const toRemove = this.workspaceTabs.openTabs().filter((t) => !t.isPinned && t.id !== tabId);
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
      this.workspaceTabs.closeAllTabs(),
    );
  }

  private closeTabsAndReload(tabsToClear: WorkspaceTab[], applyClose: () => void): void {
    this.saveActiveTabSnapshot();
    const removedIdsToDelete: string[] = [];
    for (const tab of tabsToClear) {
      const state = this.tabStateRegistry.getTabState(tab.id);
      if (!isSystemTab(tab.toolId)) {
        const tool = this.toolRegistry.getTool(tab.toolId);
        const values = state?.values ?? {};
        const hasContent = tool ? this.hasPrimaryContent(tool, values) : false;
        const inRecent = !this.clearedFromRecentTabs.has(tab.id) && (state?.inRecent ?? hasContent);
        if (inRecent && hasContent) {
          void this.persistTabState({
            tabId: tab.id,
            toolId: tab.toolId,
            title: tab.title,
            values,
            selectedLanguage: state?.selectedLanguage,
            editorMode: state?.editorMode,
            editorViewState: state?.editorViewState,
            diffEditorViewState: state?.diffEditorViewState,
            inRecent: true,
          });
        } else {
          removedIdsToDelete.push(tab.id);
        }
      }
      this.tabStateRegistry.clearTabState(tab.id);
      this.clearedFromRecentTabs.delete(tab.id);
    }
    if (removedIdsToDelete.length > 0) {
      void this.storage.deleteTabStates(removedIdsToDelete);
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
    this.flushActiveTabState();
    const current = this.tabStateRegistry.getTabState(tabId);
    const duplicated = this.workspaceTabs.duplicateTab(tabId);
    if (!duplicated) return;

    const duplicatedValues = current?.values ? { ...current.values } : {};
    const tool = this.toolRegistry.getTool(duplicated.toolId);
    const hasContent = tool ? this.hasPrimaryContent(tool, duplicatedValues) : false;

    if (current) {
      this.tabStateRegistry.saveTabSnapshot(duplicated.id, {
        ...current,
        tabId: duplicated.id,
        values: duplicatedValues,
        inRecent: hasContent,
      });
    }

    if (hasContent && !isSystemTab(duplicated.toolId)) {
      void this.persistTabState({
        tabId: duplicated.id,
        toolId: duplicated.toolId,
        title: duplicated.title,
        values: duplicatedValues,
        selectedLanguage: current?.selectedLanguage,
        editorMode: current?.editorMode,
        editorViewState: current?.editorViewState,
        diffEditorViewState: current?.diffEditorViewState,
        inRecent: true,
      });
    }

    this.loadTabIntoExecution(duplicated.id);
    this.saveSession();
  }

  /** Activate an open Recent tab, or reopen a closed Recent tab with its saved tabId and state */
  openRecentEntry(entry: PersistedTabState): void {
    const isOpen = this.workspaceTabs.openTabs().some((t) => t.id === entry.tabId);
    if (isOpen) {
      this.activateTab(entry.tabId);
      return;
    }

    const tool = this.toolRegistry.getTool(entry.toolId);
    if (!tool) return;

    this.flushActiveTabState();
    this.clearedFromRecentTabs.delete(entry.tabId);
    this.tabStateRegistry.saveTabSnapshot(entry.tabId, {
      toolId: entry.toolId,
      values: { ...entry.values },
      selectedLanguage: entry.selectedLanguage,
      editorMode: entry.editorMode,
      editorViewState: entry.editorViewState,
      diffEditorViewState: entry.diffEditorViewState,
      inRecent: entry.inRecent,
    });

    this.workspaceTabs.openTab(
      entry.toolId,
      { title: entry.title || tool.name, icon: tool.icon },
      { forceNew: true, tabId: entry.tabId },
    );
    this.loadTabIntoExecution(entry.tabId);
    this.saveSession();
  }

  /** Clear the Recent list while keeping currently open tabs intact and persisted for reload */
  async clearRecentHistory(): Promise<void> {
    if (this.tabStateTimer !== null) {
      clearTimeout(this.tabStateTimer);
      this.tabStateTimer = null;
    }
    this.saveActiveTabSnapshot();

    const openTabs = this.workspaceTabs.openTabs();
    const openIds = new Set(openTabs.map((t) => t.id));
    for (const tab of openTabs) {
      this.clearedFromRecentTabs.add(tab.id);
      if (!isSystemTab(tab.toolId)) {
        this.tabStateRegistry.saveTabSnapshot(tab.id, {
          toolId: tab.toolId,
          inRecent: false,
        });
      }
    }

    await this.storage.clearRecentHistory(openIds);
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
            const openTabIds = new Set((session.tabs as WorkspaceTab[]).map((t) => t.id));
            for (const state of persistedStates) {
              if (openTabIds.has(state.tabId) && !this.tabStateRegistry.getTabState(state.tabId)) {
                this.tabStateRegistry.saveTabSnapshot(state.tabId, {
                  toolId: state.toolId,
                  values: state.values,
                  selectedLanguage: state.selectedLanguage,
                  editorMode: state.editorMode,
                  editorViewState: state.editorViewState,
                  diffEditorViewState: state.diffEditorViewState,
                  inRecent: state.inRecent,
                });
                const tool = this.toolRegistry.getTool(state.toolId);
                if (
                  state.inRecent === false &&
                  tool &&
                  this.hasPrimaryContent(tool, state.values)
                ) {
                  this.clearedFromRecentTabs.add(state.tabId);
                }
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

  private flushActiveTabState(captureViewState = true): void {
    if (this.tabStateTimer !== null) {
      clearTimeout(this.tabStateTimer);
      this.tabStateTimer = null;
    }

    const currentTab = this.workspaceTabs.activeTab();
    if (!currentTab || isSystemTab(currentTab.toolId)) return;

    if (captureViewState) {
      this.saveActiveTabSnapshot();
    }

    const tool = this.toolRegistry.getTool(currentTab.toolId);
    const state = this.tabStateRegistry.getTabState(currentTab.id);
    if (!tool || !state) return;

    const hasContent = this.hasPrimaryContent(tool, state.values);
    const hasMeaningfulState =
      hasContent ||
      state.editorMode === 'plain' ||
      state.editorViewState !== undefined ||
      state.diffEditorViewState !== undefined ||
      (state.selectedLanguage !== undefined && state.selectedLanguage !== 'auto');

    if (!hasMeaningfulState) return;

    const inRecent =
      !this.clearedFromRecentTabs.has(currentTab.id) && (state.inRecent ?? hasContent);
    void this.persistTabState({
      tabId: currentTab.id,
      toolId: currentTab.toolId,
      title: currentTab.title,
      values: state.values,
      selectedLanguage: state.selectedLanguage,
      editorMode: state.editorMode,
      editorViewState: state.editorViewState,
      diffEditorViewState: state.diffEditorViewState,
      inRecent,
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

  private hasPrimaryContent(tool: MicrotoolDefinition, values: Record<string, unknown>): boolean {
    return tool.inputs.some((param) => {
      const role = resolveInputRole(param, tool.inputs, tool.workspaceType);
      if (role !== 'primary' && role !== 'secondary') return false;
      const val = values[param.id];
      return typeof val === 'string'
        ? val.length > 0
        : val !== undefined && val !== null && val !== '';
    });
  }

  private scheduleTabStateSave(run: Pick<ToolExecutionRun, 'toolId' | 'values'>): void {
    const activeTab = this.workspaceTabs.activeTab();
    if (!activeTab || isSystemTab(activeTab.toolId) || activeTab.toolId !== run.toolId) {
      return;
    }

    const tool = this.toolRegistry.getTool(activeTab.toolId);
    if (!tool) return;

    const tabId = activeTab.id;
    const toolId = activeTab.toolId;
    const title = activeTab.title;
    const values = { ...run.values };
    const selectedLanguage = this.toolExecution.selectedLanguage();
    const editorMode = this._activeEditorMode();
    const savedState = this.tabStateRegistry.getTabState(tabId);

    if (this.clearedFromRecentTabs.has(tabId)) {
      if (canonicalJson(values) !== canonicalJson(savedState?.values ?? {})) {
        this.clearedFromRecentTabs.delete(tabId);
      }
    }

    const inRecent = !this.clearedFromRecentTabs.has(tabId) && this.hasPrimaryContent(tool, values);
    this.tabStateRegistry.saveTabSnapshot(tabId, {
      toolId,
      values,
      selectedLanguage,
      editorMode,
      inRecent,
    });

    if (this.tabStateTimer !== null) {
      clearTimeout(this.tabStateTimer);
    }
    this.tabStateTimer = setTimeout(() => {
      this.tabStateTimer = null;
      const latestState = this.tabStateRegistry.getTabState(tabId);
      void this.persistTabState({
        tabId,
        toolId,
        title,
        values,
        selectedLanguage,
        editorMode,
        editorViewState: latestState?.editorViewState,
        diffEditorViewState: latestState?.diffEditorViewState,
        inRecent,
      });
    }, TAB_STATE_DEBOUNCE_MS);
  }

  private async persistTabState(params: {
    tabId: string;
    toolId: string;
    title: string;
    values: Record<string, unknown>;
    selectedLanguage?: string;
    editorMode?: 'monaco' | 'plain';
    editorViewState?: unknown;
    diffEditorViewState?: unknown;
    inRecent: boolean;
  }): Promise<void> {
    const openIds = new Set(this.workspaceTabs.openTabs().map((t) => t.id));
    const result = await this.storage.saveTabState(
      {
        tabId: params.tabId,
        toolId: params.toolId,
        title: params.title,
        values: params.values,
        ...(params.selectedLanguage && params.selectedLanguage !== 'auto'
          ? { selectedLanguage: params.selectedLanguage }
          : {}),
        ...(params.editorMode ? { editorMode: params.editorMode } : {}),
        ...(params.editorViewState !== undefined
          ? { editorViewState: params.editorViewState }
          : {}),
        ...(params.diffEditorViewState !== undefined
          ? { diffEditorViewState: params.diffEditorViewState }
          : {}),
        inRecent: params.inRecent,
      },
      openIds,
    );
    if (!result.saved && result.reason === 'exceeds-limit') {
      const sizeMb = ((result.byteSize ?? 0) / (1024 * 1024)).toFixed(2);
      this.auxiliary.logMessage({
        toolId: params.toolId,
        operation: 'Local State Persistence Warning',
        status: 'warning',
        details: `Tab "${params.tabId}" payload (${sizeMb} MB) exceeds the 2 MB per-tab IndexedDB persistence limit and was not saved.`,
      });
    }
  }
}
