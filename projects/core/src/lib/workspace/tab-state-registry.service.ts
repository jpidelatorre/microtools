import { Injectable } from '@angular/core';

export interface TabState {
  tabId: string;
  toolId: string;
  values: Record<string, unknown>;
  selectedLanguage?: string;
  editorMode?: 'monaco' | 'plain';
  isDirty?: boolean;
  inRecent?: boolean;
  editorViewState?: unknown;
  diffEditorViewState?: unknown;
}

@Injectable({
  providedIn: 'root',
})
export class TabStateRegistryService {
  private readonly states = new Map<string, TabState>();
  private activeViewStateCapture:
    (() => Partial<Pick<TabState, 'editorViewState' | 'diffEditorViewState'>> | null) | null = null;

  /**
   * Register a callback that captures the active editor's view state before a tab switch.
   * Returns an unregister function.
   */
  registerActiveViewStateCapture(
    capture: () => Partial<Pick<TabState, 'editorViewState' | 'diffEditorViewState'>> | null,
  ): () => void {
    this.activeViewStateCapture = capture;
    return () => {
      if (this.activeViewStateCapture === capture) {
        this.activeViewStateCapture = null;
      }
    };
  }

  /** Capture the active editor's view state if a workspace host is registered */
  captureActiveViewState(): Partial<
    Pick<TabState, 'editorViewState' | 'diffEditorViewState'>
  > | null {
    return this.activeViewStateCapture ? this.activeViewStateCapture() : null;
  }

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
      });
    } else if (snapshot.toolId) {
      this.states.set(tabId, {
        tabId,
        toolId: snapshot.toolId,
        values: snapshot.values ? { ...snapshot.values } : {},
        selectedLanguage: snapshot.selectedLanguage,
        editorMode: snapshot.editorMode,
        isDirty: snapshot.isDirty ?? false,
        inRecent: snapshot.inRecent,
        editorViewState: snapshot.editorViewState,
        diffEditorViewState: snapshot.diffEditorViewState,
      });
    }
  }

  /**
   * Get existing tab state or initialize with provided defaults.
   */
  getOrCreateTabState(tabId: string, toolId: string, defaults?: Partial<TabState>): TabState {
    let state = this.states.get(tabId);
    if (!state) {
      state = {
        tabId,
        toolId,
        values: defaults?.values ? { ...defaults.values } : {},
        selectedLanguage: defaults?.selectedLanguage,
        editorMode: defaults?.editorMode,
        isDirty: defaults?.isDirty ?? false,
        inRecent: defaults?.inRecent,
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
