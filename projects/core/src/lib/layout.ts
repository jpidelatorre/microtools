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
  private readonly _sidebarWidth = signal<number>(260);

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
    this._activeSidebarView.update((current) => (current === view ? null : view));
  }

  /** Set active sidebar view explicitly (or null to collapse) */
  setActiveSidebarView(view: SidebarView | null): void {
    this._activeSidebarView.set(view);
  }

  /** Set sidebar width in pixels (clamped between 180px and 800px) */
  setSidebarWidth(width: number): void {
    const clamped = Math.max(180, Math.min(800, width));
    this._sidebarWidth.set(clamped);
  }
}
