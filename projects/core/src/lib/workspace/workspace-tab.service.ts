import { Injectable, computed, signal } from '@angular/core';
import { WorkspaceTab } from './workspace-tab';

export interface OpenTabOptions {
  /** Activate the tab immediately (defaults to true) */
  activate?: boolean;
  /** Force creating a new tab instance even if a tab with the same toolId is already open */
  forceNew?: boolean;
  /** Initial pinned state */
  pinned?: boolean;
  /** Explicit tab ID to reuse when reopening a persisted tab */
  tabId?: string;
}

function findLastPinnedIndex(tabs: WorkspaceTab[]): number {
  for (let i = tabs.length - 1; i >= 0; i--) {
    if (tabs[i].isPinned) return i;
  }
  return -1;
}

let nextTabCounter = 1;

@Injectable({
  providedIn: 'root',
})
export class WorkspaceTabService {
  private readonly _openTabs = signal<WorkspaceTab[]>([]);
  private readonly _activeTabId = signal<string | null>(null);

  /** All currently open tabs */
  readonly openTabs = this._openTabs.asReadonly();

  /** Currently active tab identifier */
  readonly activeTabId = this._activeTabId.asReadonly();

  /** Currently active tab object */
  readonly activeTab = computed<WorkspaceTab | null>(() => {
    const activeId = this._activeTabId();
    if (!activeId) return null;
    return this._openTabs().find((t) => t.id === activeId) ?? null;
  });

  /** Pinned tabs locked to the left */
  readonly pinnedTabs = computed<WorkspaceTab[]>(() => this._openTabs().filter((t) => t.isPinned));

  /** Unpinned scrollable tabs */
  readonly unpinnedTabs = computed<WorkspaceTab[]>(() =>
    this._openTabs().filter((t) => !t.isPinned),
  );

  /**
   * Open a tool tab. If a tab for this tool is already open and forceNew is false,
   * it will activate the existing tab. Otherwise creates a new tab instance.
   */
  openTab(
    toolId: string,
    metadata?: { title?: string; icon?: string; state?: Record<string, unknown> },
    options: OpenTabOptions = {},
  ): WorkspaceTab {
    const activate = options.activate ?? true;
    const forceNew = options.forceNew ?? false;
    const currentTabs = this._openTabs();

    if (!forceNew) {
      const existing = currentTabs.find((t) => t.toolId === toolId);
      if (existing) {
        if (activate) {
          this._activeTabId.set(existing.id);
        }
        return existing;
      }
    }

    const newTab: WorkspaceTab = {
      id: options.tabId ?? `tab-${Date.now()}-${nextTabCounter++}`,
      toolId,
      title: metadata?.title || toolId,
      icon: metadata?.icon || '⚡',
      isPinned: options.pinned ?? false,
      state: metadata?.state ? { ...metadata.state } : undefined,
    };

    if (newTab.isPinned) {
      // Insert after the last pinned tab
      const lastPinnedIndex = findLastPinnedIndex(currentTabs);
      const updated = [...currentTabs];
      if (lastPinnedIndex === -1) {
        updated.unshift(newTab);
      } else {
        updated.splice(lastPinnedIndex + 1, 0, newTab);
      }
      this._openTabs.set(updated);
    } else {
      this._openTabs.set([...currentTabs, newTab]);
    }

    if (activate) {
      this._activeTabId.set(newTab.id);
    }

    return newTab;
  }

  /** Set the active tab by ID */
  activateTab(tabId: string): void {
    const tab = this._openTabs().find((t) => t.id === tabId);
    if (tab) {
      this._activeTabId.set(tabId);
    }
  }

  /** Close a single tab by ID and activate an adjacent tab if it was active */
  closeTab(tabId: string): void {
    const currentTabs = this._openTabs();
    const index = currentTabs.findIndex((t) => t.id === tabId);
    if (index === -1) return;

    const remaining = currentTabs.filter((t) => t.id !== tabId);
    this._openTabs.set(remaining);

    if (this._activeTabId() === tabId) {
      if (remaining.length === 0) {
        this._activeTabId.set(null);
      } else {
        // Prefer adjacent tab: same index if within bounds, else previous index
        const nextIndex = Math.min(index, remaining.length - 1);
        this._activeTabId.set(remaining[nextIndex].id);
      }
    }
  }

  /** Close all other unpinned tabs except the specified tab */
  closeOtherTabs(tabId: string): void {
    const currentTabs = this._openTabs();
    const target = currentTabs.find((t) => t.id === tabId);
    if (!target) return;

    const remaining = currentTabs.filter((t) => t.isPinned || t.id === tabId);
    this._openTabs.set(remaining);
    this._activeTabId.set(tabId);
  }

  /** Close all unpinned tabs positioned after the specified tab */
  closeTabsToRight(tabId: string): void {
    const currentTabs = this._openTabs();
    const targetIndex = currentTabs.findIndex((t) => t.id === tabId);
    if (targetIndex === -1) return;

    const remaining = currentTabs.filter((t, idx) => {
      if (idx <= targetIndex) return true;
      return t.isPinned; // Pinned tabs are immune
    });

    this._openTabs.set(remaining);

    // If active tab was among closed tabs, set target as active
    if (!remaining.some((t) => t.id === this._activeTabId())) {
      this._activeTabId.set(tabId);
    }
  }

  /** Close all unpinned tabs */
  closeAllTabs(): void {
    const remaining = this._openTabs().filter((t) => t.isPinned);
    this._openTabs.set(remaining);

    if (remaining.length > 0) {
      if (!remaining.some((t) => t.id === this._activeTabId())) {
        this._activeTabId.set(remaining[0].id);
      }
    } else {
      this._activeTabId.set(null);
    }
  }

  /** Toggle pinned state of a tab */
  togglePin(tabId: string): void {
    const tab = this._openTabs().find((t) => t.id === tabId);
    if (!tab) return;
    if (tab.isPinned) {
      this.unpinTab(tabId);
    } else {
      this.pinTab(tabId);
    }
  }

  /** Pin a tab and move it to the pinned section */
  pinTab(tabId: string): void {
    const currentTabs = this._openTabs();
    const index = currentTabs.findIndex((t) => t.id === tabId);
    if (index === -1) return;

    const tab = currentTabs[index];
    if (tab.isPinned) return;

    const withoutTab = currentTabs.filter((t) => t.id !== tabId);
    const pinnedTab: WorkspaceTab = { ...tab, isPinned: true };

    const lastPinnedIndex = findLastPinnedIndex(withoutTab);
    if (lastPinnedIndex === -1) {
      withoutTab.unshift(pinnedTab);
    } else {
      withoutTab.splice(lastPinnedIndex + 1, 0, pinnedTab);
    }

    this._openTabs.set(withoutTab);
  }

  /** Unpin a tab and move it to the start of unpinned section */
  unpinTab(tabId: string): void {
    const currentTabs = this._openTabs();
    const index = currentTabs.findIndex((t) => t.id === tabId);
    if (index === -1) return;

    const tab = currentTabs[index];
    if (!tab.isPinned) return;

    const withoutTab = currentTabs.filter((t) => t.id !== tabId);
    const unpinnedTab: WorkspaceTab = { ...tab, isPinned: false };

    const lastPinnedIndex = findLastPinnedIndex(withoutTab);
    withoutTab.splice(lastPinnedIndex + 1, 0, unpinnedTab);

    this._openTabs.set(withoutTab);
  }

  /** Duplicate a tab and place it directly adjacent to the original */
  duplicateTab(tabId: string): WorkspaceTab | null {
    const currentTabs = this._openTabs();
    const index = currentTabs.findIndex((t) => t.id === tabId);
    if (index === -1) return null;

    const original = currentTabs[index];
    const duplicate: WorkspaceTab = {
      id: `tab-${Date.now()}-${nextTabCounter++}`,
      toolId: original.toolId,
      title: `${original.title} (Copy)`,
      icon: original.icon,
      isPinned: false,
      state: original.state ? { ...original.state } : undefined,
    };

    const updated = [...currentTabs];
    updated.splice(index + 1, 0, duplicate);
    this._openTabs.set(updated);
    this._activeTabId.set(duplicate.id);

    return duplicate;
  }

  /** Export current open tabs and active tab for session persistence */
  exportSession(): { tabs: WorkspaceTab[]; activeTabId: string | null } {
    return {
      tabs: this._openTabs(),
      activeTabId: this._activeTabId(),
    };
  }

  /** Restore a previously exported tab session */
  restoreSession(session: { tabs: WorkspaceTab[]; activeTabId: string | null }): void {
    if (!session || !Array.isArray(session.tabs)) return;
    this._openTabs.set(session.tabs);
    this._activeTabId.set(session.activeTabId);
  }
}
