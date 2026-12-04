import 'fake-indexeddb/auto';
import { TestBed } from '@angular/core/testing';
import Dexie from 'dexie';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { StorageService } from './storage.service';

describe('StorageService', () => {
  let service: StorageService;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [StorageService],
    });
    service = TestBed.inject(StorageService);
    await service.clearTabStates();
  });

  afterEach(() => {
    (service as unknown as { _db: Dexie | null })._db?.close();
  });

  it('should return default settings if none saved', async () => {
    const settings = await service.getSettings();
    expect(settings).toBeDefined();
    expect(settings.theme).toBe('auto');
    expect(settings.mobileLayoutMode).toBe('single');
    expect(settings.reducedMotion).toBe(false);
  });

  it('should save and update user settings', async () => {
    await service.saveSettings({
      theme: 'vs-dark',
      reducedMotion: true,
      mobileLayoutMode: 'stacked',
    });

    const updated = await service.getSettings();
    expect(updated.theme).toBe('vs-dark');
    expect(updated.reducedMotion).toBe(true);
    expect(updated.mobileLayoutMode).toBe('stacked');
  });

  it('should upgrade Dexie v2 to v3 and drop the legacy history table cleanly', async () => {
    // Seed a legacy v2 database under a separate test DB name? No, use MicrotoolsDB after deleting it.
    await service.clearTabStates();
    // Close the service's DB instance and delete MicrotoolsDB to simulate a v2 -> v3 upgrade
    await service.getAllTabStates();
    const internalDb = (service as unknown as { db: Dexie }).db;
    internalDb.close();
    await new Promise((r) => setTimeout(r, 10));
    await internalDb.delete();

    const v2Db = new Dexie('MicrotoolsDB', {
      indexedDB: indexedDB,
      IDBKeyRange: IDBKeyRange,
    });
    v2Db.version(1).stores({
      settings: 'id',
      history: '++id, toolId, timestamp',
    });
    v2Db.version(2).stores({
      settings: 'id',
      history: '++id, toolId, timestamp',
      tabStates: 'tabId, toolId, updatedAt',
    });
    await v2Db.open();
    await v2Db.table('history').add({
      toolId: 'text-data-studio',
      inputs: { sourceText: 'legacy-v2' },
      timestamp: 1000,
    });
    await v2Db.table('tabStates').put({
      tabId: 'legacy-tab-1',
      toolId: 'diff-studio',
      values: { originalText: 'a' },
      updatedAt: 2000,
    });
    v2Db.close();

    // Re-instantiate StorageService to trigger v3 upgrade
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [StorageService] });
    service = TestBed.inject(StorageService);

    // Wait for DB open via getAllTabStates
    const allStates = await service.getAllTabStates();
    const upgradedDb = (service as unknown as { db: Dexie }).db;
    expect(upgradedDb.verno).toBe(3);
    expect(upgradedDb.tables.some((t) => t.name === 'history')).toBe(false);
    expect(allStates.some((s) => s.tabId === 'legacy-tab-1')).toBe(true);
    // Starting Recent fresh: legacy history rows are not migrated
    expect(await service.getRecentHistory()).toEqual([]);
  });

  it('should persist, retrieve, update in place, and filter recentHistory by inRecent', async () => {
    const res = await service.saveTabState({
      tabId: 'tab-1',
      toolId: 'text-data-studio',
      title: 'Data Format Studio',
      values: { sourceText: '{"hello":"world"}', targetFormat: 'yaml' },
      editorMode: 'plain',
      inRecent: true,
    });
    expect(res.saved).toBe(true);

    const fetched = await service.getTabState('tab-1');
    expect(fetched).toBeDefined();
    expect(fetched?.tabId).toBe('tab-1');
    expect(fetched?.toolId).toBe('text-data-studio');
    expect(fetched?.title).toBe('Data Format Studio');
    expect(fetched?.editorMode).toBe('plain');
    expect(fetched?.inRecent).toBe(true);
    expect(service.recentHistory().length).toBe(1);

    // Clearing input to empty sets inRecent: false and removes from recentHistory
    await service.saveTabState({
      tabId: 'tab-1',
      toolId: 'text-data-studio',
      title: 'Data Format Studio',
      values: { sourceText: '' },
      inRecent: false,
    });
    expect(service.recentHistory().length).toBe(0);
    expect((await service.getTabState('tab-1'))?.inRecent).toBe(false);

    await service.deleteTabState('tab-1');
    expect(await service.getTabState('tab-1')).toBeUndefined();
  });

  it('should strip editorViewState and diffEditorViewState when payload exceeds 2 MB, and only skip if core still exceeds 2 MB', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    // 1. Core values small, but editorViewState pushes total over 2 MB -> strips viewState and saves
    const largeViewState = { padding: 'v'.repeat(2 * 1024 * 1024 + 512) };
    const degradedRes = await service.saveTabState({
      tabId: 'tab-degraded',
      toolId: 'diff-studio',
      title: 'Diff Studio',
      values: { originalText: 'keep me', modifiedText: 'and me' },
      editorViewState: largeViewState,
      diffEditorViewState: { extra: 'x' },
      inRecent: true,
    });

    expect(degradedRes.saved).toBe(true);
    const savedDegraded = await service.getTabState('tab-degraded');
    expect(savedDegraded?.values).toEqual({ originalText: 'keep me', modifiedText: 'and me' });
    expect(savedDegraded?.editorViewState).toBeUndefined();
    expect(savedDegraded?.diffEditorViewState).toBeUndefined();
    expect(warnSpy).not.toHaveBeenCalled();

    // 2. Core values alone exceed 2 MB -> skips persistence with warning
    const oversizedText = 'x'.repeat(2 * 1024 * 1024 + 1024);
    const skippedRes = await service.saveTabState({
      tabId: 'tab-huge',
      toolId: 'text-data-studio',
      title: 'Data Format Studio',
      values: { sourceText: oversizedText },
      inRecent: true,
    });

    expect(skippedRes.saved).toBe(false);
    expect(skippedRes.reason).toBe('exceeds-limit');
    expect(skippedRes.byteSize).toBeGreaterThan(2 * 1024 * 1024);
    expect(await service.getTabState('tab-huge')).toBeUndefined();
    expect(warnSpy).toHaveBeenCalled();

    warnSpy.mockRestore();
  });

  it('should enforce 50-entry Recent cap by evicting oldest closed tabs first and never evicting open tabs', async () => {
    const openTabIds = new Set(['open-1', 'open-2']);

    // Save 2 open tabs first (oldest timestamps)
    for (const openId of openTabIds) {
      await service.saveTabState(
        {
          tabId: openId,
          toolId: 'text-data-studio',
          title: openId,
          values: { sourceText: openId },
          inRecent: true,
        },
        openTabIds,
      );
      await new Promise((r) => setTimeout(r, 2));
    }

    // Save 52 closed tabs -> total 54 -> oldest 4 closed tabs should be evicted, open tabs retained
    for (let i = 1; i <= 52; i++) {
      await service.saveTabState(
        {
          tabId: `closed-${i}`,
          toolId: 'diff-studio',
          title: `Closed ${i}`,
          values: { originalText: `item-${i}` },
          inRecent: true,
        },
        openTabIds,
      );
      await new Promise((r) => setTimeout(r, 2));
    }

    const recent = await service.getRecentHistory(100);
    expect(recent.length).toBe(50);
    const recentIds = new Set(recent.map((r) => r.tabId));
    expect(recentIds.has('open-1')).toBe(true);
    expect(recentIds.has('open-2')).toBe(true);
    expect(recentIds.has('closed-1')).toBe(false);
    expect(recentIds.has('closed-4')).toBe(false);
    expect(recentIds.has('closed-5')).toBe(true);
    expect(recentIds.has('closed-52')).toBe(true);
  });

  it('should clear Recent list while keeping open tabs persisted for reload', async () => {
    const openTabIds = new Set(['tab-open']);
    await service.saveTabState(
      {
        tabId: 'tab-open',
        toolId: 'text-data-studio',
        title: 'Data Format Studio',
        values: { sourceText: 'keep-for-reload' },
        inRecent: true,
      },
      openTabIds,
    );
    await service.saveTabState(
      {
        tabId: 'tab-closed',
        toolId: 'diff-studio',
        title: 'Diff Studio',
        values: { originalText: 'delete-me' },
        inRecent: true,
      },
      openTabIds,
    );

    await service.clearRecentHistory(openTabIds);

    expect(service.recentHistory()).toEqual([]);
    expect(await service.getTabState('tab-closed')).toBeUndefined();
    const openState = await service.getTabState('tab-open');
    expect(openState).toBeDefined();
    expect(openState?.inRecent).toBe(false);
    expect(openState?.values['sourceText']).toBe('keep-for-reload');
  });
});
