import { Injectable } from '@angular/core';
import Dexie, { Table } from 'dexie';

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

  constructor() {
    super('MicrotoolsDB', {
      indexedDB: typeof indexedDB !== 'undefined' ? indexedDB : undefined,
      IDBKeyRange: typeof IDBKeyRange !== 'undefined' ? IDBKeyRange : undefined,
    });
    this.version(1).stores({
      settings: 'id',
      history: '++id, toolId, timestamp',
    });
  }
}

@Injectable({
  providedIn: 'root',
})
export class StorageService {
  private _db: MicrotoolsDatabase | null = null;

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

  /** Retrieve execution history for a given tool */
  async getToolHistory(toolId: string, limit = 20): Promise<ToolHistoryEntry[]> {
    try {
      return await this.db.history
        .where('toolId')
        .equals(toolId)
        .reverse()
        .sortBy('timestamp')
        .then((items) => items.slice(0, limit));
    } catch (e) {
      console.warn('Could not read tool history from IndexedDB:', e);
      return [];
    }
  }

  /** Save a tool execution history entry */
  async saveToolHistory(entry: {
    toolId: string;
    inputs: Record<string, unknown>;
  }): Promise<void> {
    try {
      await this.db.history.add({
        toolId: entry.toolId,
        inputs: entry.inputs,
        timestamp: Date.now(),
      });
    } catch (e) {
      console.warn('Could not save tool history entry to IndexedDB:', e);
    }
  }

  /** Clear all history records */
  async clearHistory(): Promise<void> {
    try {
      await this.db.history.clear();
    } catch (e) {
      console.warn('Could not clear history in IndexedDB:', e);
    }
  }
}
