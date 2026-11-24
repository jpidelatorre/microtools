import { Injectable, inject, signal } from '@angular/core';
import { StorageService } from './storage.service';

@Injectable({
  providedIn: 'root',
})
export class PinnedToolsService {
  private readonly storage = inject(StorageService);

  private readonly _pinnedTools = signal<string[]>([]);
  readonly pinnedTools = this._pinnedTools.asReadonly();

  isPinned(toolId: string): boolean {
    return this._pinnedTools().includes(toolId);
  }

  togglePin(toolId: string): void {
    const current = new Set(this._pinnedTools());
    if (current.has(toolId)) {
      current.delete(toolId);
    } else {
      current.add(toolId);
    }
    const updated = Array.from(current);
    this._pinnedTools.set(updated);
    void this.storage.saveSettings({ pinnedTools: updated });
  }

  async load(): Promise<void> {
    try {
      const settings = await this.storage.getSettings();
      this._pinnedTools.set(settings.pinnedTools ?? []);
    } catch (e) {
      console.warn('Could not load pinned tools from storage:', e);
    }
  }
}
