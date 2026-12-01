import 'fake-indexeddb/auto';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { StorageService } from './storage.service';

describe('StorageService', () => {
  let service: StorageService;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [StorageService],
    });
    service = TestBed.inject(StorageService);
    await service.clearHistory();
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

  it('should save and retrieve tool execution history', async () => {
    await service.saveToolHistory({
      toolId: 'tracer-text-tool',
      inputs: { input: 'hello world' },
    });

    await service.saveToolHistory({
      toolId: 'tracer-text-tool',
      inputs: { input: 'second test' },
    });

    const history = await service.getToolHistory('tracer-text-tool');
    expect(history.length).toBe(2);
    expect(history[0].inputs['input']).toBe('second test'); // newest first
  });

  it('should clear history', async () => {
    await service.saveToolHistory({
      toolId: 'tracer-text-tool',
      inputs: { input: 'to clear' },
    });

    await service.clearHistory();
    const history = await service.getToolHistory('tracer-text-tool');
    expect(history.length).toBe(0);
    expect(service.recentHistory().length).toBe(0);
  });

  it('should return cross-tool recent history sorted by timestamp descending and update reactive signal', async () => {
    await service.saveToolHistory({ toolId: 'tool-a', inputs: { a: 1 } });
    await new Promise((r) => setTimeout(r, 5));
    await service.saveToolHistory({ toolId: 'tool-b', inputs: { b: 2 } });
    await new Promise((r) => setTimeout(r, 5));
    await service.saveToolHistory({ toolId: 'tool-a', inputs: { a: 3 } });

    const recent = await service.getRecentHistory(2);
    expect(recent.length).toBe(2);
    expect(recent[0].toolId).toBe('tool-a');
    expect(recent[0].inputs['a']).toBe(3);
    expect(recent[1].toolId).toBe('tool-b');
    expect(recent[0].timestamp).toBeGreaterThanOrEqual(recent[1].timestamp);

    expect(service.recentHistory().length).toBe(3);
    expect(service.recentHistory()[0].inputs['a']).toBe(3);
  });

  it('should suppress consecutive duplicate snapshots per tool', async () => {
    await service.saveToolHistory({ toolId: 'tool-a', inputs: { text: 'same', opt: 1 } });
    await service.saveToolHistory({ toolId: 'tool-a', inputs: { opt: 1, text: 'same' } });

    let history = await service.getToolHistory('tool-a');
    expect(history.length).toBe(1);

    // Different inputs for same tool should be saved
    await service.saveToolHistory({ toolId: 'tool-a', inputs: { text: 'changed', opt: 1 } });
    history = await service.getToolHistory('tool-a');
    expect(history.length).toBe(2);

    // Reverting to 'same' after 'changed' is not consecutive, so it should be saved
    await service.saveToolHistory({ toolId: 'tool-a', inputs: { text: 'same', opt: 1 } });
    history = await service.getToolHistory('tool-a');
    expect(history.length).toBe(3);
  });

  it('should enforce a 50-entry retention cap across all tools', async () => {
    for (let i = 1; i <= 55; i++) {
      await service.saveToolHistory({
        toolId: i % 2 === 0 ? 'tool-a' : 'tool-b',
        inputs: { index: i },
      });
    }

    const allRecent = await service.getRecentHistory(100);
    expect(allRecent.length).toBe(50);
    expect(allRecent[0].inputs['index']).toBe(55);
    expect(allRecent[49].inputs['index']).toBe(6);
    expect(service.recentHistory().length).toBe(50);
  });

  it('should persist, retrieve, and delete tabStates in Dexie v2', async () => {
    await service.clearTabStates();

    const res = await service.saveTabState({
      tabId: 'tab-1',
      toolId: 'text-data-studio',
      values: { sourceText: '{"hello":"world"}', targetFormat: 'yaml' },
    });
    expect(res.saved).toBe(true);

    const fetched = await service.getTabState('tab-1');
    expect(fetched).toBeDefined();
    expect(fetched?.tabId).toBe('tab-1');
    expect(fetched?.toolId).toBe('text-data-studio');
    expect(fetched?.values).toEqual({ sourceText: '{"hello":"world"}', targetFormat: 'yaml' });
    expect(typeof fetched?.updatedAt).toBe('number');

    await service.saveTabState({
      tabId: 'tab-2',
      toolId: 'diff-studio',
      values: { originalText: 'a', modifiedText: 'b' },
    });
    const all = await service.getAllTabStates();
    expect(all.length).toBe(2);

    await service.deleteTabState('tab-1');
    expect(await service.getTabState('tab-1')).toBeUndefined();

    await service.deleteTabStates(['tab-2']);
    expect((await service.getAllTabStates()).length).toBe(0);
  });

  it('should skip persisting tabStates exceeding 2 MB and warn', async () => {
    await service.clearTabStates();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const oversizedText = 'x'.repeat(2 * 1024 * 1024 + 1024);
    const res = await service.saveTabState({
      tabId: 'tab-huge',
      toolId: 'text-data-studio',
      values: { sourceText: oversizedText },
    });

    expect(res.saved).toBe(false);
    expect(res.reason).toBe('exceeds-limit');
    expect(res.byteSize).toBeGreaterThan(2 * 1024 * 1024);
    expect(await service.getTabState('tab-huge')).toBeUndefined();
    expect(warnSpy).toHaveBeenCalled();

    warnSpy.mockRestore();
  });
});
