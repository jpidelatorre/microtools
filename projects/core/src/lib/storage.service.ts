import { Injectable, signal } from '@angular/core';
import Dexie, { Table } from 'dexie';

const MAX_HISTORY_ENTRIES = 50;
export const MAX_TAB_STATE_BYTES = 2 * 1024 * 1024; // 2 MB per-tab cap

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
    a.localeCompare(b)
  );
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
}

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

export interface ToolHistoryEntry {
  id?: number;
  toolId: string;
  inputs: Record<string, unknown>;
  timestamp: number;
}

export interface PersistedTabState {
  tabId: string;
  toolId: string;
  values: Record<string, unknown>;
  selectedLanguage?: string;
  updatedAt: number;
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
  history!: Table<ToolHistoryEntry, number>;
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
  }
}

@Injectable({
  providedIn: 'root',
})
export class StorageService {
  private _db: MicrotoolsDatabase | null = null;
  private readonly _recentHistory = signal<ToolHistoryEntry[]>([]);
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

  /** Retrieve cross-tool recent execution history sorted newest first */
  async getRecentHistory(limit = MAX_HISTORY_ENTRIES): Promise<ToolHistoryEntry[]> {
    try {
      const all = await this.db.history.toArray();
      all.sort((a, b) => b.timestamp - a.timestamp || (b.id ?? 0) - (a.id ?? 0));
      return all.slice(0, limit);
    } catch (e) {
      console.warn('Could not read recent history from IndexedDB:', e);
      return [];
    }
  }

  /** Retrieve execution history for a given tool */
  async getToolHistory(toolId: string, limit = 20): Promise<ToolHistoryEntry[]> {
    try {
      const items = await this.db.history.where('toolId').equals(toolId).toArray();
      items.sort((a, b) => b.timestamp - a.timestamp || (b.id ?? 0) - (a.id ?? 0));
      return items.slice(0, limit);
    } catch (e) {
      console.warn('Could not read tool history from IndexedDB:', e);
      return [];
    }
  }

  /** Save a tool execution history entry, suppressing consecutive duplicates per tool and capping at 50 entries */
  async saveToolHistory(entry: {
    toolId: string;
    inputs: Record<string, unknown>;
  }): Promise<void> {
    try {
      const existingForTool = await this.db.history.where('toolId').equals(entry.toolId).toArray();
      existingForTool.sort((a, b) => b.timestamp - a.timestamp || (b.id ?? 0) - (a.id ?? 0));
      const latestForTool = existingForTool[0];
      if (latestForTool && canonicalJson(latestForTool.inputs) === canonicalJson(entry.inputs)) {
        return;
      }

      await this.db.history.add({
        toolId: entry.toolId,
        inputs: entry.inputs,
        timestamp: Date.now(),
      });

      const all = await this.db.history.toArray();
      if (all.length > MAX_HISTORY_ENTRIES) {
        all.sort((a, b) => b.timestamp - a.timestamp || (b.id ?? 0) - (a.id ?? 0));
        const toDeleteIds = all
          .slice(MAX_HISTORY_ENTRIES)
          .map((item) => item.id)
          .filter((id): id is number => id !== undefined);
        if (toDeleteIds.length > 0) {
          await this.db.history.bulkDelete(toDeleteIds);
        }
      }

      await this.refreshRecentHistory();
    } catch (e) {
      console.warn('Could not save tool history entry to IndexedDB:', e);
    }
  }

  /** Clear all history records */
  async clearHistory(): Promise<void> {
    try {
      await this.db.history.clear();
      this._recentHistory.set([]);
    } catch (e) {
      console.warn('Could not clear history in IndexedDB:', e);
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

  /** Persist a tab's input values to IndexedDB, enforcing the 2 MB per-tab cap */
  async saveTabState(state: {
    tabId: string;
    toolId: string;
    values: Record<string, unknown>;
    selectedLanguage?: string;
  }): Promise<SaveTabStateResult> {
    const record: PersistedTabState = {
      tabId: state.tabId,
      toolId: state.toolId,
      values: state.values,
      ...(state.selectedLanguage ? { selectedLanguage: state.selectedLanguage } : {}),
      updatedAt: Date.now(),
    };

    try {
      const byteSize = this.textEncoder.encode(JSON.stringify(record)).length;
      if (byteSize > MAX_TAB_STATE_BYTES) {
        console.warn(
          `Skipping IndexedDB persistence for tab "${state.tabId}": payload (${byteSize} bytes) exceeds 2 MB limit.`
        );
        return { saved: false, reason: 'exceeds-limit', byteSize };
      }

      await this.db.tabStates.put(record);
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
    } catch (e) {
      console.warn('Could not delete tab state from IndexedDB:', e);
    }
  }

  /** Delete multiple persisted tab state records */
  async deleteTabStates(tabIds: string[]): Promise<void> {
    if (tabIds.length === 0) return;
    try {
      await this.db.tabStates.bulkDelete(tabIds);
    } catch (e) {
      console.warn('Could not bulk delete tab states from IndexedDB:', e);
    }
  }

  /** Clear all persisted tab states */
  async clearTabStates(): Promise<void> {
    try {
      await this.db.tabStates.clear();
    } catch (e) {
      console.warn('Could not clear tab states in IndexedDB:', e);
    }
  }

  private async refreshRecentHistory(): Promise<void> {
    const recent = await this.getRecentHistory(MAX_HISTORY_ENTRIES);
    this._recentHistory.set(recent);
  }
}
