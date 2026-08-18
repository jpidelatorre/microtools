import {
  Component,
  ElementRef,
  HostListener,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { WorkspaceTab, getToolIcon } from '@microtools/core';

export interface ContextMenuState {
  x: number;
  y: number;
  tab: WorkspaceTab;
}

@Component({
  selector: 'microtools-workspace-tab-strip',
  templateUrl: './workspace-tab-strip.html',
  styleUrl: './workspace-tab-strip.css',
})
export class WorkspaceTabStrip {
  getToolIcon = getToolIcon;
  /** All currently open tabs */
  readonly tabs = input<WorkspaceTab[]>([]);

  /** Currently active tab ID */
  readonly activeTabId = input<string | null>(null);

  /** Emitted when a tab is clicked / activated */
  readonly tabActivate = output<string>();

  /** Emitted when a tab close button is clicked */
  readonly tabClose = output<string>();

  /** Emitted when "Close Others" is chosen from context menu */
  readonly tabCloseOthers = output<string>();

  /** Emitted when "Close to the Right" is chosen from context menu */
  readonly tabCloseToRight = output<string>();

  /** Emitted when "Close All" is chosen */
  readonly tabCloseAll = output<void>();

  /** Emitted when a tab pin state is toggled */
  readonly tabTogglePin = output<string>();

  /** Emitted when a tab is duplicated */
  readonly tabDuplicate = output<string>();

  /** Context menu state */
  readonly contextMenu = signal<ContextMenuState | null>(null);

  /** Overflow dropdown open state */
  readonly isOverflowOpen = signal<boolean>(false);

  /** Pinned tabs subset */
  readonly pinnedTabs = computed(() => this.tabs().filter((t) => t.isPinned));

  /** Unpinned tabs subset */
  readonly unpinnedTabs = computed(() => this.tabs().filter((t) => !t.isPinned));

  private readonly scrollContainer = viewChild<ElementRef<HTMLElement>>('scrollContainer');

  onTabClick(tab: WorkspaceTab): void {
    this.tabActivate.emit(tab.id);
  }

  onTabAuxClick(event: MouseEvent, tab: WorkspaceTab): void {
    // Middle-click (button 1) closes tab
    if (event.button === 1) {
      event.preventDefault();
      this.tabClose.emit(tab.id);
    }
  }

  onCloseClick(event: MouseEvent, tab: WorkspaceTab): void {
    event.stopPropagation();
    this.tabClose.emit(tab.id);
  }

  onContextMenu(event: MouseEvent, tab: WorkspaceTab): void {
    event.preventDefault();
    event.stopPropagation();
    this.contextMenu.set({
      x: event.clientX,
      y: event.clientY,
      tab,
    });
  }

  closeContextMenu(): void {
    this.contextMenu.set(null);
  }

  toggleOverflow(event: MouseEvent): void {
    event.stopPropagation();
    this.isOverflowOpen.update((open) => !open);
  }

  closeOverflow(): void {
    this.isOverflowOpen.set(false);
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    if (this.contextMenu()) {
      this.closeContextMenu();
    }
    if (this.isOverflowOpen()) {
      this.closeOverflow();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeContextMenu();
    this.closeOverflow();
  }
}
