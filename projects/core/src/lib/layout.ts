import { Injectable, signal, computed } from '@angular/core';

export type MobileLayoutMode = 'single' | 'stacked';
export type ActiveTab = 'input' | 'options' | 'output';
export type EffectiveLayout = 'single' | 'stacked' | 'side-by-side';
export type SidebarView = 'tools' | 'favorites' | 'settings' | string;

export interface LayoutPersistenceState {
  sidebarWidth?: number;
  sidebarVisible?: boolean;
  activeSidebarView?: SidebarView | null;
  auxiliaryHeight?: number;
  auxiliaryVisible?: boolean;
  mobileMode?: MobileLayoutMode;
}

const LAYOUT_STORAGE_KEY = 'microtools:layout';

@Injectable({
  providedIn: 'root',
})
export class LayoutService {
  private readonly _isMobile = signal<boolean>(
    typeof window !== 'undefined' ? window.innerWidth < 768 : true
  );
  private readonly _mobileMode = signal<MobileLayoutMode>('single');
  private readonly _activeTab = signal<ActiveTab>('input');

  private readonly _activeSidebarView = signal<SidebarView | null>('tools');
  private readonly _lastSidebarView = signal<SidebarView>('tools');
  private readonly _sidebarWidth = signal<number>(260);

  private readonly _auxiliaryVisible = signal<boolean>(false);
  private readonly _auxiliaryHeight = signal<number>(160);

  /** Whether the current viewport is considered mobile (<768px) */
  readonly isMobile = this._isMobile.asReadonly();

  /** Active mobile presentation mode: 'single' (tabbed) or 'stacked' (up/down) */
  readonly mobileMode = this._mobileMode.asReadonly();

  /** Currently selected tab when in single pane mode */
  readonly activeTab = this._activeTab.asReadonly();

  /** Currently active Primary Side Bar view ('tools', 'favorites', 'settings', etc.) */
  readonly activeSidebarView = this._activeSidebarView.asReadonly();

  /** Whether the Primary Side Bar is currently expanded and visible */
  readonly sidebarVisible = computed<boolean>(() => this._activeSidebarView() !== null);

  /** Current width in pixels of the Primary Side Bar */
  readonly sidebarWidth = this._sidebarWidth.asReadonly();

  /** Whether the bottom Auxiliary Panel is expanded and visible */
  readonly auxiliaryVisible = this._auxiliaryVisible.asReadonly();

  /** Current height in pixels of the bottom Auxiliary Panel */
  readonly auxiliaryHeight = this._auxiliaryHeight.asReadonly();

  /** Effective layout mode based on viewport and user preference */
  readonly effectiveLayout = computed<EffectiveLayout>(() => {
    if (this._isMobile()) {
      return this._mobileMode();
    }
    return 'side-by-side';
  });

  constructor() {
    this.loadLayoutState();
  }

  /** Toggle mobile mode between single pane and stacked up/down */
  toggleMobileMode(): void {
    this._mobileMode.update((mode) => (mode === 'single' ? 'stacked' : 'single'));
    this.saveLayoutState();
  }

  /** Set mobile mode explicitly */
  setMobileMode(mode: MobileLayoutMode): void {
    this._mobileMode.set(mode);
    this.saveLayoutState();
  }

  /** Set active single pane tab */
  setActiveTab(tab: ActiveTab): void {
    this._activeTab.set(tab);
  }

  /** Set mobile viewport status */
  setIsMobile(isMobile: boolean): void {
    this._isMobile.set(isMobile);
  }

  /** Set or change the active sidebar view (null closes sidebar) */
  setActiveSidebarView(view: SidebarView | null): void {
    if (view !== null) {
      this._lastSidebarView.set(view);
    }
    this._activeSidebarView.set(view);
    this.saveLayoutState();
  }

  /** Toggle a sidebar view: opens if different or closed, closes if same view is clicked */
  toggleSidebarView(view: SidebarView): void {
    if (this._activeSidebarView() === view) {
      this._activeSidebarView.set(null);
    } else {
      this._lastSidebarView.set(view);
      this._activeSidebarView.set(view);
    }
    this.saveLayoutState();
  }

  /** Toggle sidebar expanded / collapsed state */
  toggleSidebarCollapse(): void {
    if (this.sidebarVisible()) {
      this._activeSidebarView.set(null);
    } else {
      this._activeSidebarView.set(this._lastSidebarView() || 'tools');
    }
    this.saveLayoutState();
  }

  /** Set sidebar width in pixels (clamped between 180px and 800px) */
  setSidebarWidth(width: number, maxWidth = 800): void {
    const minWidth = 180;
    const clamped = Math.max(minWidth, Math.min(maxWidth, width));
    this._sidebarWidth.set(clamped);
    this.saveLayoutState();
  }

  /**
   * Apply pointer drag resizing to the Primary Side Bar.
   * Snaps to collapsed if dragged below snap threshold (< 140px).
   * Clamps between min (180px) and max (45% / maxWidth).
   */
  applySidebarDrag(newWidth: number, maxWidth = 800): void {
    const snapThreshold = 140;
    if (newWidth < snapThreshold) {
      this._activeSidebarView.set(null);
    } else {
      if (!this.sidebarVisible()) {
        this._activeSidebarView.set(this._lastSidebarView() || 'tools');
      }
      this.setSidebarWidth(newWidth, maxWidth);
    }
    this.saveLayoutState();
  }

  /** Toggle auxiliary panel collapse state */
  toggleAuxiliary(visible?: boolean): void {
    this._auxiliaryVisible.update((current) => (visible !== undefined ? visible : !current));
    this.saveLayoutState();
  }

  /** Set auxiliary panel visibility explicitly */
  setAuxiliaryVisible(visible: boolean): void {
    this._auxiliaryVisible.set(visible);
    this.saveLayoutState();
  }

  /** Set auxiliary height in pixels (clamped between 100px and 600px) */
  setAuxiliaryHeight(height: number, maxHeight = 600): void {
    const minHeight = 100;
    const clamped = Math.max(minHeight, Math.min(maxHeight, height));
    this._auxiliaryHeight.set(clamped);
    this.saveLayoutState();
  }

  /**
   * Apply pointer drag resizing to the bottom Auxiliary Panel.
   * Snaps to collapsed if dragged below snap threshold (< 80px).
   * Clamps between min (100px) and max (50% / maxHeight).
   */
  applyAuxiliaryDrag(newHeight: number, maxHeight = 600): void {
    const snapThreshold = 80;
    if (newHeight < snapThreshold) {
      this._auxiliaryVisible.set(false);
    } else {
      this._auxiliaryVisible.set(true);
      this.setAuxiliaryHeight(newHeight, maxHeight);
    }
    this.saveLayoutState();
  }

  /** Reset all panels and splitters to default initial dimensions */
  resetLayout(): void {
    this._activeSidebarView.set('tools');
    this._sidebarWidth.set(260);
    this._auxiliaryVisible.set(false);
    this._auxiliaryHeight.set(160);
    this.saveLayoutState();
  }

  private loadLayoutState(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(LAYOUT_STORAGE_KEY);
      if (raw) {
        const saved: LayoutPersistenceState = JSON.parse(raw);
        if (typeof saved.sidebarWidth === 'number') {
          this._sidebarWidth.set(saved.sidebarWidth);
        }
        if (saved.activeSidebarView !== undefined) {
          this._activeSidebarView.set(saved.activeSidebarView);
        }
        if (typeof saved.auxiliaryHeight === 'number') {
          this._auxiliaryHeight.set(saved.auxiliaryHeight);
        }
        if (typeof saved.auxiliaryVisible === 'boolean') {
          this._auxiliaryVisible.set(saved.auxiliaryVisible);
        }
        if (saved.mobileMode) {
          this._mobileMode.set(saved.mobileMode);
        }
      }
    } catch (e) {
      console.warn('Failed to load layout from localStorage:', e);
    }
  }

  private saveLayoutState(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const state: LayoutPersistenceState = {
        sidebarWidth: this._sidebarWidth(),
        activeSidebarView: this._activeSidebarView(),
        auxiliaryHeight: this._auxiliaryHeight(),
        auxiliaryVisible: this._auxiliaryVisible(),
        mobileMode: this._mobileMode(),
      };
      localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Failed to save layout to localStorage:', e);
    }
  }
}
