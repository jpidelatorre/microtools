import { Injectable, signal, computed } from '@angular/core';

export type MobileLayoutMode = 'single' | 'stacked';
export type ActiveTab = 'input' | 'options' | 'output';
export type EffectiveLayout = 'single' | 'stacked' | 'side-by-side';
export type SidebarView = 'tools' | 'favorites' | 'settings' | string;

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

  /** Toggle mobile mode between single pane and stacked up/down */
  toggleMobileMode(): void {
    this._mobileMode.update((mode) => (mode === 'single' ? 'stacked' : 'single'));
  }

  /** Set mobile mode explicitly */
  setMobileMode(mode: MobileLayoutMode): void {
    this._mobileMode.set(mode);
  }

  /** Set active single pane tab */
  setActiveTab(tab: ActiveTab): void {
    this._activeTab.set(tab);
  }

  /** Set mobile status (e.g. on window resize or in tests) */
  setIsMobile(isMobile: boolean): void {
    this._isMobile.set(isMobile);
  }

  /**
   * Toggle a sidebar view: if the view is already active, collapse the sidebar (set null);
   * otherwise activate the requested view and expand the sidebar.
   */
  toggleSidebarView(view: SidebarView): void {
    this._activeSidebarView.update((current) => {
      if (current === view) {
        return null;
      }
      this._lastSidebarView.set(view);
      return view;
    });
  }

  /** Set active sidebar view explicitly (or null to collapse) */
  setActiveSidebarView(view: SidebarView | null): void {
    if (view !== null) {
      this._lastSidebarView.set(view);
    }
    this._activeSidebarView.set(view);
  }

  /** Toggle sidebar collapse state (double-click splitter action) */
  toggleSidebarCollapse(): void {
    if (this.sidebarVisible()) {
      this._activeSidebarView.set(null);
    } else {
      this._activeSidebarView.set(this._lastSidebarView() || 'tools');
    }
  }

  /** Set sidebar width in pixels (clamped between 180px and 800px) */
  setSidebarWidth(width: number, maxWidth = 800): void {
    const minWidth = 180;
    const clamped = Math.max(minWidth, Math.min(maxWidth, width));
    this._sidebarWidth.set(clamped);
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
  }

  /** Toggle auxiliary panel collapse state */
  toggleAuxiliary(visible?: boolean): void {
    this._auxiliaryVisible.update((current) => (visible !== undefined ? visible : !current));
  }

  /** Set auxiliary panel visibility explicitly */
  setAuxiliaryVisible(visible: boolean): void {
    this._auxiliaryVisible.set(visible);
  }

  /** Set auxiliary height in pixels (clamped between 100px and 600px) */
  setAuxiliaryHeight(height: number, maxHeight = 600): void {
    const minHeight = 100;
    const clamped = Math.max(minHeight, Math.min(maxHeight, height));
    this._auxiliaryHeight.set(clamped);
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
  }

  /** Reset all panels and splitters to default initial dimensions */
  resetLayout(): void {
    this._activeSidebarView.set('tools');
    this._sidebarWidth.set(260);
    this._auxiliaryVisible.set(false);
    this._auxiliaryHeight.set(160);
  }
}
