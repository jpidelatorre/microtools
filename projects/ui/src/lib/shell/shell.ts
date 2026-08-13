import { Component, inject, signal } from '@angular/core';
import { ActiveTab, LayoutService } from '@microtools/core';

@Component({
  selector: 'microtools-shell',
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class Shell {
  protected readonly layoutService = inject(LayoutService);
  protected readonly isMobile = this.layoutService.isMobile;
  protected readonly effectiveLayout = this.layoutService.effectiveLayout;
  protected readonly activeTab = this.layoutService.activeTab;
  protected readonly mobileMode = this.layoutService.mobileMode;

  /** Split position percentage (0–100) for side-by-side mode */
  protected readonly splitPercent = signal<number>(50);

  setTab(tab: ActiveTab): void {
    this.layoutService.setActiveTab(tab);
  }

  toggleMobileMode(): void {
    this.layoutService.toggleMobileMode();
  }

  onSplitterKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowLeft') {
      this.splitPercent.update((p) => Math.max(20, p - 5));
      event.preventDefault();
    } else if (event.key === 'ArrowRight') {
      this.splitPercent.update((p) => Math.min(80, p + 5));
      event.preventDefault();
    }
  }
}
