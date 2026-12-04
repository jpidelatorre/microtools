import { Injectable, signal } from '@angular/core';
import Dexie, { Table } from 'dexie';

export const MAX_RECENT_ENTRIES = 50;
export const MAX_TAB_STATE_BYTES = 2 * 1024 * 1024; // 2 MB per-tab cap

export type AppTheme = 'vs-dark' | 'vs-light' | 'hc-black' | 'auto';

export interface FontConfig {
  family: string;
  size: number;
  letterSpacing: number;
}

export interface UserSettings {
  id: string;
  theme: AppTheme;
  reducedMotion: boolean;
  mobileLayoutMode: 'single' | 'stacked';
  uiFont: FontConfig;
  editorFont: FontConfig;
  pinnedTools: string[];
  perToolSettings: Record<string, Record<string, unknown>>;
}

export interface PersistedTabState {
  tabId: string;
  toolId: string;
  title: string;
  values: Record<string, unknown>;
  selectedLanguage?: string;
  editorMode?: 'monaco' | 'plain';
  editorViewState?: unknown;
  diffEditorViewState?: unknown;
  updatedAt: number;
  inRecent: boolean;
}

export interface SaveTabStateInput {
  tabId: string;
  toolId: string;
  title?: string;
  values: Record<string, unknown>;
  selectedLanguage?: string;
  editorMode?: 'monaco' | 'plain';
  editorViewState?: unknown;
  diffEditorViewState?: unknown;
  inRecent?: boolean;
}

export interface SaveTabStateResult {
  saved: boolean;
  reason?: 'exceeds-limit' | 'error';
  byteSize?: number;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  id: 'settings',
  theme: 'auto',
  reducedMotion: false,
  mobileLayoutMode: 'single',
  uiFont: {
    family: 'Inter, system-ui, sans-serif',
    size: 14,
    letterSpacing: 0,
  },
  editorFont: {
    family: 'Roboto Mono, monospace',
    size: 14,
    letterSpacing: 0,
  },
  pinnedTools: [],
  perToolSettings: {},
};

export class MicrotoolsDatabase extends Dexie {
  settings!: Table<UserSettings, string>;
  tabStates!: Table<PersistedTabState, string>;

  constructor() {
    super('MicrotoolsDB', {
      indexedDB: typeof indexedDB !== 'undefined' ? indexedDB : undefined,
      IDBKeyRange: typeof IDBKeyRange !== 'undefined' ? IDBKeyRange : undefined,
    });
    this.version(1).stores({
      settings: 'id',
      history: '++id, toolId, timestamp',
    });
    this.version(2).stores({
      settings: 'id',
      history: '++id, toolId, timestamp',
      tabStates: 'tabId, toolId, updatedAt',
    });
    this.version(3).stores({
      settings: 'id',
      history: null,
      tabStates: 'tabId, toolId, updatedAt',
    });
  }
}

@Injectable({
  providedIn: 'root',
})
export class StorageService {
  private _db: MicrotoolsDatabase | null = null;
  private readonly _recentHistory = signal<PersistedTabState[]>([]);
  private readonly textEncoder = new TextEncoder();

  readonly recentHistory = this._recentHistory.asReadonly();

  constructor() {
    void this.refreshRecentHistory();
  }

  private get db(): MicrotoolsDatabase {
    if (!this._db) {
      this._db = new MicrotoolsDatabase();
    }
    return this._db;
  }

  /** Retrieve stored user settings or default settings */
  async getSettings(): Promise<UserSettings> {
    try {
      const saved = await this.db.settings.get('settings');
      if (saved) {
        return { ...DEFAULT_USER_SETTINGS, ...saved };
      }
    } catch (e) {
      console.warn('Could not read settings from IndexedDB, using defaults:', e);
    }
    return { ...DEFAULT_USER_SETTINGS };
  }

  /** Save or update user settings */
  async saveSettings(settings: Partial<UserSettings>): Promise<void> {
    try {
      const current = await this.getSettings();
      const updated: UserSettings = {
        ...current,
        ...settings,
        id: 'settings',
      };
      await this.db.settings.put(updated);
    } catch (e) {
      console.warn('Could not persist settings to IndexedDB:', e);
    }
  }

  /** Retrieve tab-backed recent entries sorted newest first */
  async getRecentHistory(limit = MAX_RECENT_ENTRIES): Promise<PersistedTabState[]> {
    try {
      const all = await this.db.tabStates.toArray();
      const recent = all.filter((entry) => entry.inRecent === true);
      recent.sort((a, b) => b.updatedAt - a.updatedAt || b.tabId.localeCompare(a.tabId));
      return recent.slice(0, limit);
    } catch (e) {
      console.warn('Could not read recent history from IndexedDB:', e);
      return [];
    }
  }

  /**
   * Clear all entries from Recent while leaving currently open tabs persisted
   * for reload with `inRecent: false`.
   */
  async clearRecentHistory(openTabIds?: ReadonlySet<string>): Promise<void> {
    try {
      const all = await this.db.tabStates.toArray();
      const closedIds: string[] = [];
      const openUpdates: PersistedTabState[] = [];

      for (const entry of all) {
        if (openTabIds?.has(entry.tabId)) {
          if (entry.inRecent) {
            openUpdates.push({ ...entry, inRecent: false });
          }
        } else {
          closedIds.push(entry.tabId);
        }
      }

      if (closedIds.length > 0) {
        await this.db.tabStates.bulkDelete(closedIds);
      }
      if (openUpdates.length > 0) {
        await this.db.tabStates.bulkPut(openUpdates);
      }
      this._recentHistory.set([]);
    } catch (e) {
      console.warn('Could not clear recent history in IndexedDB:', e);
    }
  }

  /** Retrieve a persisted tab state by tabId */
  async getTabState(tabId: string): Promise<PersistedTabState | undefined> {
    try {
      return await this.db.tabStates.get(tabId);
    } catch (e) {
      console.warn('Could not read tab state from IndexedDB:', e);
      return undefined;
    }
  }

  /** Retrieve all persisted tab states from IndexedDB */
  async getAllTabStates(): Promise<PersistedTabState[]> {
    try {
      return await this.db.tabStates.toArray();
    } catch (e) {
      console.warn('Could not read tab states from IndexedDB:', e);
      return [];
    }
  }

  /**
   * Persist a tab's state to IndexedDB, gracefully stripping editor view states
   * if needed to stay under the 2 MB per-tab cap, and enforcing the 50-entry Recent cap
   * by evicting oldest closed tabs first.
   */
  async saveTabState(
    state: SaveTabStateInput,
    openTabIds?: ReadonlySet<string>,
  ): Promise<SaveTabStateResult> {
    const record: PersistedTabState = {
      tabId: state.tabId,
      toolId: state.toolId,
      title: state.title ?? state.toolId,
      values: state.values,
      ...(state.selectedLanguage ? { selectedLanguage: state.selectedLanguage } : {}),
      ...(state.editorMode ? { editorMode: state.editorMode } : {}),
      ...(state.editorViewState !== undefined ? { editorViewState: state.editorViewState } : {}),
      ...(state.diffEditorViewState !== undefined
        ? { diffEditorViewState: state.diffEditorViewState }
        : {}),
      updatedAt: Date.now(),
      inRecent: state.inRecent ?? false,
    };

    try {
      let recordToSave: PersistedTabState = record;
      let byteSize = this.textEncoder.encode(JSON.stringify(recordToSave)).length;

      if (byteSize > MAX_TAB_STATE_BYTES) {
        if (record.editorViewState !== undefined || record.diffEditorViewState !== undefined) {
          const { editorViewState: _evs, diffEditorViewState: _devs, ...coreRecord } = record;
          recordToSave = coreRecord;
          byteSize = this.textEncoder.encode(JSON.stringify(recordToSave)).length;
        }

        if (byteSize > MAX_TAB_STATE_BYTES) {
          console.warn(
            `Skipping IndexedDB persistence for tab "${state.tabId}": payload (${byteSize} bytes) exceeds 2 MB limit.`,
          );
          return { saved: false, reason: 'exceeds-limit', byteSize };
        }
      }

      await this.db.tabStates.put(recordToSave);

      if (recordToSave.inRecent) {
        await this.evictExcessRecentClosedTabs(openTabIds);
      }

      await this.refreshRecentHistory();
      return { saved: true, byteSize };
    } catch (e) {
      console.warn('Could not persist tab state to IndexedDB:', e);
      return { saved: false, reason: 'error' };
    }
  }

  /** Delete a single persisted tab state record */
  async deleteTabState(tabId: string): Promise<void> {
    try {
      await this.db.tabStates.delete(tabId);
      await this.refreshRecentHistory();
    } catch (e) {
      console.warn('Could not delete tab state from IndexedDB:', e);
    }
  }

  /** Delete multiple persisted tab state records */
  async deleteTabStates(tabIds: string[]): Promise<void> {
    if (tabIds.length === 0) return;
    try {
      await this.db.tabStates.bulkDelete(tabIds);
      await this.refreshRecentHistory();
    } catch (e) {
      console.warn('Could not bulk delete tab states from IndexedDB:', e);
    }
  }

  /** Clear all persisted tab states */
  async clearTabStates(): Promise<void> {
    try {
      await this.db.tabStates.clear();
      this._recentHistory.set([]);
    } catch (e) {
      console.warn('Could not clear tab states in IndexedDB:', e);
    }
  }

  private async evictExcessRecentClosedTabs(openTabIds?: ReadonlySet<string>): Promise<void> {
    const all = await this.db.tabStates.toArray();
    const recent = all.filter((entry) => entry.inRecent === true);
    if (recent.length <= MAX_RECENT_ENTRIES) return;

    recent.sort((a, b) => a.updatedAt - b.updatedAt || a.tabId.localeCompare(b.tabId));
    let excess = recent.length - MAX_RECENT_ENTRIES;
    const toEvictIds: string[] = [];

    for (const entry of recent) {
      if (excess <= 0) break;
      if (!openTabIds?.has(entry.tabId)) {
        toEvictIds.push(entry.tabId);
        excess--;
      }
    }

    if (toEvictIds.length > 0) {
      await this.db.tabStates.bulkDelete(toEvictIds);
    }
  }

  private async refreshRecentHistory(): Promise<void> {
    const recent = await this.getRecentHistory(MAX_RECENT_ENTRIES);
    this._recentHistory.set(recent);
  }
}
