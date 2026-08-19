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
  readonly splitPercent = signal<number>(50);
  readonly isDragging = signal<boolean>(false);

  setTab(tab: ActiveTab): void {
    this.layoutService.setActiveTab(tab);
  }

  toggleMobileMode(): void {
    this.layoutService.toggleMobileMode();
  }

  onSplitterPointerDown(event: PointerEvent): void {
    const target = event.currentTarget as HTMLElement;
    target.setPointerCapture(event.pointerId);

    this.isDragging.set(true);
    this.updateSplitFromPointer(event);
    event.preventDefault();
  }

  onSplitterPointerMove(event: PointerEvent): void {
    if (!this.isDragging()) return;
    this.updateSplitFromPointer(event);
  }

  onSplitterPointerUp(event: PointerEvent): void {
    if (!this.isDragging()) return;

    const target = event.currentTarget as HTMLElement;
    try {
      target.releasePointerCapture(event.pointerId);
    } catch {
      // ignore if pointer capture was already released
    }

    this.isDragging.set(false);
  }

  onSplitterDoubleClick(): void {
    this.splitPercent.set(50);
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

  private updateSplitFromPointer(event: PointerEvent): void {
    const target = event.currentTarget as HTMLElement;
    const container = target.closest('.shell-content') as HTMLElement;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    if (rect.width > 0) {
      const percent = ((event.clientX - rect.left) / rect.width) * 100;
      const clamped = Math.max(20, Math.min(80, Math.round(percent)));
      this.splitPercent.set(clamped);
    }
  }
}
