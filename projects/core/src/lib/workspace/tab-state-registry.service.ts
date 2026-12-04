import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, PLATFORM_ID, inject } from '@angular/core';

export interface RetainedTextModel {
  getValue(): string;
  dispose(): void;
}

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
  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly states = new Map<string, TabState>();
  private readonly textModels = new Map<string, RetainedTextModel>();
  private activeViewStateCapture:
    (() => Partial<Pick<TabState, 'editorViewState' | 'diffEditorViewState'>> | null) | null = null;

  constructor() {
    if (isPlatformBrowser(this.platformId) && typeof window !== 'undefined') {
      const onBeforeUnload = () => {
        this.disposeAllModels();
      };
      window.addEventListener('beforeunload', onBeforeUnload);
      this.destroyRef.onDestroy(() => {
        window.removeEventListener('beforeunload', onBeforeUnload);
        this.disposeAllModels();
      });
    } else {
      this.destroyRef.onDestroy(() => {
        this.disposeAllModels();
      });
    }
  }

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

  /** Retrieve a retained live text model for an open tab slot */
  getTextModel<T extends RetainedTextModel = RetainedTextModel>(
    tabId: string,
    slot: string,
  ): T | undefined {
    return this.textModels.get(`${tabId}:${slot}`) as T | undefined;
  }

  /** Retain a live text model for an open tab slot, disposing any replaced model */
  setTextModel(tabId: string, slot: string, model: RetainedTextModel): void {
    const key = `${tabId}:${slot}`;
    const existing = this.textModels.get(key);
    if (existing && existing !== model) {
      existing.dispose();
    }
    this.textModels.set(key, model);
  }

  /** Dispose all retained text models belonging to a specific tab */
  disposeTabModels(tabId: string): void {
    const prefix = `${tabId}:`;
    for (const [key, model] of this.textModels.entries()) {
      if (key.startsWith(prefix)) {
        model.dispose();
        this.textModels.delete(key);
      }
    }
  }

  /** Dispose all retained text models across all tabs */
  disposeAllModels(): void {
    for (const model of this.textModels.values()) {
      model.dispose();
    }
    this.textModels.clear();
  }

  /** Remove tab state and dispose its retained models when a tab is closed */
  clearTabState(tabId: string): void {
    this.states.delete(tabId);
    this.disposeTabModels(tabId);
  }

  /** Clear all tab states and dispose all retained models */
  clearAll(): void {
    this.states.clear();
    this.disposeAllModels();
  }
}
