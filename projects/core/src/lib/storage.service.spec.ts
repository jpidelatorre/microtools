import 'fake-indexeddb/auto';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { StorageService } from './storage.service';

describe('StorageService', () => {
  let service: StorageService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [StorageService],
    });
    service = TestBed.inject(StorageService);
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
  });
});
