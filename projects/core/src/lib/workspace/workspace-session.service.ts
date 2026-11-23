import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { MicrotoolDefinition, resolveInputRole } from '@microtools/plugin-sdk';
import { ToolExecutionRun, ToolExecutionService } from '../execution/tool-execution.service';
import { MicroUrlService } from '../micro-url.service';
import { StorageService } from '../storage.service';
import { ToolRegistryService } from '../tool-registry.service';
import { TabStateRegistryService } from './tab-state-registry.service';
import { SystemViewType, getSystemViewType, isSystemTab } from './workspace-tab';
import { WorkspaceTabService } from './workspace-tab.service';

const SESSION_STORAGE_KEY = 'microtools:session';
const HISTORY_DEBOUNCE_MS = 500;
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
  private readonly destroyRef = inject(DestroyRef);

  private readonly _shareCopied = signal<boolean>(false);
  private historyTimer: ReturnType<typeof setTimeout> | null = null;
  private shareCopiedTimer: ReturnType<typeof setTimeout> | null = null;

  readonly openTabs = this.workspaceTabs.openTabs;
  readonly activeTabId = this.workspaceTabs.activeTabId;
  readonly activeTab = this.workspaceTabs.activeTab;
  readonly shareCopied = this._shareCopied.asReadonly();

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
    });

    this.destroyRef.onDestroy(() => {
      unsubscribe();
      if (this.historyTimer !== null) {
        clearTimeout(this.historyTimer);
        this.historyTimer = null;
      }
      if (this.shareCopiedTimer !== null) {
        clearTimeout(this.shareCopiedTimer);
        this.shareCopiedTimer = null;
      }
    });
  }

  selectTool(toolId: string, initialValues?: Record<string, unknown>): void {
    const tool = this.toolRegistry.getTool(toolId);
    if (!tool) return;

    const prevActiveId = this.workspaceTabs.activeTabId();
    this.saveActiveTabSnapshot();

    const tab = this.workspaceTabs.openTab(toolId, { title: tool.name, icon: tool.icon });
    if (initialValues !== undefined) {
      this.tabStateRegistry.saveTabSnapshot(tab.id, {
        toolId,
        values: initialValues,
      });
    }

    if (
      prevActiveId !== tab.id ||
      initialValues !== undefined ||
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
    this.tabStateRegistry.clearTabState(tabId);
    this.workspaceTabs.closeTab(tabId);
    if (wasActive) {
      this.loadTabIntoExecution(this.workspaceTabs.activeTabId());
    }
    this.saveSession();
  }

  closeOtherTabs(tabId: string): void {
    this.saveActiveTabSnapshot();
    const toRemove = this.workspaceTabs
      .openTabs()
      .filter((t) => !t.isPinned && t.id !== tabId);
    for (const tab of toRemove) {
      this.tabStateRegistry.clearTabState(tab.id);
    }

    const prevActiveId = this.workspaceTabs.activeTabId();
    this.workspaceTabs.closeOtherTabs(tabId);
    const nextActiveId = this.workspaceTabs.activeTabId();
    if (prevActiveId !== nextActiveId) {
      this.loadTabIntoExecution(nextActiveId);
    }
    this.saveSession();
  }

  closeTabsToRight(tabId: string): void {
    this.saveActiveTabSnapshot();
    const currentTabs = this.workspaceTabs.openTabs();
    const idx = currentTabs.findIndex((t) => t.id === tabId);
    if (idx !== -1) {
      const toRemove = currentTabs.filter((t, i) => i > idx && !t.isPinned);
      for (const tab of toRemove) {
        this.tabStateRegistry.clearTabState(tab.id);
      }
    }

    const prevActiveId = this.workspaceTabs.activeTabId();
    this.workspaceTabs.closeTabsToRight(tabId);
    const nextActiveId = this.workspaceTabs.activeTabId();
    if (prevActiveId !== nextActiveId) {
      this.loadTabIntoExecution(nextActiveId);
    }
    this.saveSession();
  }

  closeAllTabs(): void {
    this.saveActiveTabSnapshot();
    for (const tab of this.workspaceTabs.unpinnedTabs()) {
      this.tabStateRegistry.clearTabState(tab.id);
    }

    const prevActiveId = this.workspaceTabs.activeTabId();
    this.workspaceTabs.closeAllTabs();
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

  restoreOnStartup(hash?: string, defaultToolId = 'text-data-studio'): void {
    if (hash) {
      const restored = this.microUrl.restoreFromHash(hash);
      if (restored) {
        const tool = this.toolRegistry.getTool(restored.toolId);
        if (tool) {
          const normalized = this.microUrl.normalizeInputsForTool(tool, restored);
          this.selectTool(tool.id, normalized);
          return;
        }
      }
    }

    if (typeof localStorage !== 'undefined') {
      try {
        const rawSession = localStorage.getItem(SESSION_STORAGE_KEY);
        if (rawSession) {
          const session = JSON.parse(rawSession);
          if (session && Array.isArray(session.tabs) && session.tabs.length > 0) {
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
    });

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

    this.tabStateRegistry.saveTabSnapshot(currentTab.id, {
      toolId: currentTab.toolId,
      values: this.toolExecution.getSnapshot(),
    });
  }

  private loadTabIntoExecution(tabId: string | null): void {
    if (!tabId) {
      this.toolExecution.loadTool(null);
      return;
    }

    const tab = this.workspaceTabs.openTabs().find((t) => t.id === tabId);
    if (!tab || isSystemTab(tab.toolId)) {
      this.toolExecution.loadTool(null);
      return;
    }

    const tool = this.toolRegistry.getTool(tab.toolId);
    if (!tool) {
      this.toolExecution.loadTool(null);
      return;
    }

    const savedState = this.tabStateRegistry.getTabState(tab.id);
    this.toolExecution.loadTool(tool, savedState?.values);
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
}
