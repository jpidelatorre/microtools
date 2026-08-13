import { Injectable, signal, computed } from '@angular/core';

export type MobileLayoutMode = 'single' | 'stacked';
export type ActiveTab = 'input' | 'options' | 'output';
export type EffectiveLayout = 'single' | 'stacked' | 'side-by-side';

@Injectable({
  providedIn: 'root',
})
export class LayoutService {
  private readonly _isMobile = signal<boolean>(
    typeof window !== 'undefined' ? window.innerWidth < 768 : true
  );
  private readonly _mobileMode = signal<MobileLayoutMode>('single');
  private readonly _activeTab = signal<ActiveTab>('input');

  /** Whether the current viewport is considered mobile (<768px) */
  readonly isMobile = this._isMobile.asReadonly();

  /** Active mobile presentation mode: 'single' (tabbed) or 'stacked' (up/down) */
  readonly mobileMode = this._mobileMode.asReadonly();

  /** Currently selected tab when in single pane mode */
  readonly activeTab = this._activeTab.asReadonly();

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
}
