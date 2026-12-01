import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { ActiveTab, LayoutService } from '@microtools/core';

export type ShellOutputStatus = 'idle' | 'updated' | 'error';

const MOBILE_TABS: readonly ActiveTab[] = ['input', 'options', 'output'];
let nextShellId = 0;

@Component({
  selector: 'microtools-shell',
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class Shell {
  /** Desired desktop split orientation: 'vertical' (side-by-side) or 'horizontal' (top-down stacked split) */
  readonly orientation = input<'vertical' | 'horizontal'>('vertical');

  /** Compact summary of active options shown in mobile Stacked Mode disclosure button */
  readonly optionsSummary = input<string>('');

  /** Non-intrusive output status indicator for mobile Single Pane Mode */
  readonly outputStatus = input<ShellOutputStatus>('idle');

  private readonly elementRef = inject(ElementRef<HTMLElement>);
  protected readonly layoutService = inject(LayoutService);
  protected readonly isMobile = this.layoutService.isMobile;
  protected readonly activeTab = this.layoutService.activeTab;
  protected readonly mobileMode = this.layoutService.mobileMode;

  protected readonly shellId = `microtools-shell-${++nextShellId}`;
  protected readonly stackedOptionsExpanded = signal<boolean>(false);

  protected readonly viewedUpdated = linkedSignal<ShellOutputStatus, boolean>({
    source: this.outputStatus,
    computation: (status) => status === 'updated' && untracked(() => this.activeTab() === 'output'),
  });

  protected readonly visibleOutputStatus = computed<ShellOutputStatus>(() => {
    const status = this.outputStatus();
    if (status === 'updated' && this.viewedUpdated()) {
      return 'idle';
    }
    return status;
  });

  constructor() {
    effect(() => {
      if (this.activeTab() === 'output' && this.outputStatus() === 'updated') {
        this.viewedUpdated.set(true);
      }
    });
  }

  /** Effective layout mode taking responsive breakpoints and desktop orientation into account */
  readonly computedLayout = computed<string>(() => {
    if (this.isMobile()) {
      return this.layoutService.effectiveLayout();
    }
    return this.orientation() === 'horizontal' ? 'horizontal' : 'side-by-side';
  });

  /** Split position percentage (0–100) for side-by-side or horizontal split mode */
  readonly splitPercent = signal<number>(50);
  readonly isDragging = signal<boolean>(false);

  setTab(tab: ActiveTab): void {
    if (tab === 'output' && this.outputStatus() === 'updated') {
      this.viewedUpdated.set(true);
    }
    this.layoutService.setActiveTab(tab);
  }

  toggleStackedOptions(): void {
    this.stackedOptionsExpanded.update((expanded) => !expanded);
  }

  onTabKeydown(event: KeyboardEvent): void {
    const currentIndex = MOBILE_TABS.indexOf(this.activeTab());
    if (currentIndex === -1) return;

    let nextIndex = -1;
    switch (event.key) {
      case 'ArrowRight':
        nextIndex = (currentIndex + 1) % MOBILE_TABS.length;
        break;
      case 'ArrowLeft':
        nextIndex = (currentIndex - 1 + MOBILE_TABS.length) % MOBILE_TABS.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = MOBILE_TABS.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const nextTab = MOBILE_TABS[nextIndex];
    this.setTab(nextTab);

    const root = this.elementRef.nativeElement as HTMLElement;
    const btn = root.querySelector(`[data-tab="${nextTab}"]`);
    if (btn instanceof HTMLElement) {
      btn.focus();
    }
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
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      this.splitPercent.update((p) => Math.max(20, p - 5));
      event.preventDefault();
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      this.splitPercent.update((p) => Math.min(80, p + 5));
      event.preventDefault();
    }
  }

  private updateSplitFromPointer(event: PointerEvent): void {
    const target = event.currentTarget as HTMLElement;
    const container = target.closest('.shell-content') as HTMLElement;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    if (this.computedLayout() === 'horizontal') {
      if (rect.height > 0) {
        const percent = ((event.clientY - rect.top) / rect.height) * 100;
        const clamped = Math.max(20, Math.min(80, Math.round(percent)));
        this.splitPercent.set(clamped);
      }
    } else {
      if (rect.width > 0) {
        const percent = ((event.clientX - rect.left) / rect.width) * 100;
        const clamped = Math.max(20, Math.min(80, Math.round(percent)));
        this.splitPercent.set(clamped);
      }
    }
  }
}
