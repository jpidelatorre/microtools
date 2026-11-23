import 'fake-indexeddb/auto';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PinnedToolsService } from './pinned-tools.service';
import { StorageService } from './storage.service';

describe('PinnedToolsService', () => {
  let service: PinnedToolsService;
  let storage: StorageService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [StorageService, PinnedToolsService],
    });
    storage = TestBed.inject(StorageService);
    service = TestBed.inject(PinnedToolsService);
  });

  it('should start empty and load pinned tools from storage', async () => {
    expect(service.pinnedTools()).toEqual([]);

    await storage.saveSettings({ pinnedTools: ['text-data-studio', 'diff-studio'] });
    await service.load();

    expect(service.pinnedTools()).toEqual(['text-data-studio', 'diff-studio']);
    expect(service.isPinned('text-data-studio')).toBe(true);
    expect(service.isPinned('unknown')).toBe(false);
  });

  it('should toggle pin state and persist updated list via StorageService', async () => {
    const saveSpy = vi.spyOn(storage, 'saveSettings').mockResolvedValue(undefined);

    service.togglePin('text-data-studio');
    expect(service.pinnedTools()).toEqual(['text-data-studio']);
    expect(service.isPinned('text-data-studio')).toBe(true);
    expect(saveSpy).toHaveBeenCalledWith({ pinnedTools: ['text-data-studio'] });

    service.togglePin('diff-studio');
    expect(service.pinnedTools()).toEqual(['text-data-studio', 'diff-studio']);
    expect(saveSpy).toHaveBeenCalledWith({ pinnedTools: ['text-data-studio', 'diff-studio'] });

    service.togglePin('text-data-studio');
    expect(service.pinnedTools()).toEqual(['diff-studio']);
    expect(service.isPinned('text-data-studio')).toBe(false);
    expect(saveSpy).toHaveBeenCalledWith({ pinnedTools: ['diff-studio'] });
  });

  it('should handle storage read failures gracefully during load', async () => {
    vi.spyOn(storage, 'getSettings').mockRejectedValue(new Error('IDB unavailable'));
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await expect(service.load()).resolves.toBeUndefined();
    expect(service.pinnedTools()).toEqual([]);
    expect(warnSpy).toHaveBeenCalled();

    warnSpy.mockRestore();
  });
});
