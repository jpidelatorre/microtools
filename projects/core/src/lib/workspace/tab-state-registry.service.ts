import { Injectable } from '@angular/core';

export interface TabState {
  tabId: string;
  toolId: string;
  values: Record<string, unknown>;
  inputText: string;
  modifiedText: string;
  options: Record<string, unknown>;
  isDirty?: boolean;
  editorViewState?: unknown;
  diffEditorViewState?: unknown;
}

@Injectable({
  providedIn: 'root',
})
export class TabStateRegistryService {
  private readonly states = new Map<string, TabState>();

  /** Retrieve preserved state for a specific tab ID */
  getTabState(tabId: string): TabState | undefined {
    return this.states.get(tabId);
  }

  /**
   * Save a snapshot of a tab's current state.
   * Merges partial updates with existing tab state if present.
   */
  saveTabSnapshot(tabId: string, snapshot: Partial<TabState>): void {
    const existing = this.states.get(tabId);
    if (existing) {
      this.states.set(tabId, {
        ...existing,
        ...snapshot,
        values: {
          ...(existing.values ?? {}),
          ...(snapshot.values ?? {}),
        },
        options: {
          ...existing.options,
          ...(snapshot.options || {}),
        },
      });
    } else if (snapshot.toolId) {
      this.states.set(tabId, {
        tabId,
        toolId: snapshot.toolId,
        values: snapshot.values ? { ...snapshot.values } : {},
        inputText: snapshot.inputText ?? '',
        modifiedText: snapshot.modifiedText ?? '',
        options: snapshot.options ?? {},
        isDirty: snapshot.isDirty ?? false,
        editorViewState: snapshot.editorViewState,
        diffEditorViewState: snapshot.diffEditorViewState,
      });
    }
  }

  /**
   * Get existing tab state or initialize with provided defaults.
   */
  getOrCreateTabState(
    tabId: string,
    toolId: string,
    defaults?: Partial<TabState>
  ): TabState {
    let state = this.states.get(tabId);
    if (!state) {
      state = {
        tabId,
        toolId,
        values: defaults?.values ? { ...defaults.values } : {},
        inputText: defaults?.inputText ?? '',
        modifiedText: defaults?.modifiedText ?? '',
        options: defaults?.options ?? {},
        isDirty: defaults?.isDirty ?? false,
        editorViewState: defaults?.editorViewState,
        diffEditorViewState: defaults?.diffEditorViewState,
      };
      this.states.set(tabId, state);
    }
    return state;
  }

  /** Remove tab state from memory when a tab is closed */
  clearTabState(tabId: string): void {
    this.states.delete(tabId);
  }

  /** Clear all tab states */
  clearAll(): void {
    this.states.clear();
  }
}
