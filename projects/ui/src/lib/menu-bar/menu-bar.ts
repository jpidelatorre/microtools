import {
  Component,
  ElementRef,
  HostListener,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { MenuGroup, MenuItem, getToolIcon } from '@microtools/core';

@Component({
  selector: 'microtools-menu-bar',
  templateUrl: './menu-bar.html',
  styleUrl: './menu-bar.css',
})
export class MenuBar {
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  getToolIcon = getToolIcon;

  /** Menu groups to render (File, Edit, Tools, View, Help) */
  readonly menus = input<MenuGroup[]>([]);

  /** Whether the Primary Side Bar Explorer is currently visible */
  readonly sidebarVisible = input<boolean>(false);

  /** Mobile layout mode */
  readonly isMobile = input<boolean>(false);

  /** Feedback indicator when share URL is copied */
  readonly shareCopied = input<boolean>(false);

  /** Emitted when the leftmost Explorer toggle button is activated */
  readonly sidebarToggle = output<void>();

  /** Emitted when the mobile application menu drawer opens or closes */
  readonly mobileDrawerOpenChange = output<boolean>();

  /** Emitted when an enabled menu item is clicked */
  readonly itemClick = output<MenuItem>();

  /** Emitted when Share button in header is clicked */
  readonly shareClick = output<void>();

  /** Emitted when Settings button in header is clicked */
  readonly settingsClick = output<void>();

  /** Currently open top-level menu index (null if none open) */
  readonly activeMenuIndex = signal<number | null>(null);

  /** Currently keyboard-focused item index within the active menu */
  readonly activeItemIndex = signal<number | null>(null);

  /** Mobile drawer open state */
  readonly isMobileDrawerOpen = signal<boolean>(false);

  constructor() {
    effect(() => {
      if (this.sidebarVisible() && this.isMobileDrawerOpen()) {
        this.isMobileDrawerOpen.set(false);
        this.mobileDrawerOpenChange.emit(false);
      }
    });
  }

  onExplorerToggle(event: MouseEvent): void {
    event.stopPropagation();
    this.closeMenus();
    if (this.isMobileDrawerOpen()) {
      this.isMobileDrawerOpen.set(false);
      this.mobileDrawerOpenChange.emit(false);
    }
    this.sidebarToggle.emit();
  }

  toggleMenu(index: number, event: MouseEvent): void {
    event.stopPropagation();
    if (this.activeMenuIndex() === index) {
      this.closeMenus();
    } else {
      this.activeMenuIndex.set(index);
      this.activeItemIndex.set(null);
    }
  }

  onMenuHover(index: number): void {
    // If a menu is already open, hovering over another top menu opens it
    if (this.activeMenuIndex() !== null && this.activeMenuIndex() !== index) {
      this.activeMenuIndex.set(index);
      this.activeItemIndex.set(null);
    }
  }

  closeMenus(): void {
    this.activeMenuIndex.set(null);
    this.activeItemIndex.set(null);
  }

  isItemEnabled(item: MenuItem): boolean {
    if (item.isDivider) return false;
    return item.isEnabled ? item.isEnabled() : true;
  }

  onItemClick(item: MenuItem, event?: MouseEvent): void {
    if (event) {
      event.stopPropagation();
    }
    if (!this.isItemEnabled(item)) {
      return;
    }
    this.closeMenus();
    if (this.isMobileDrawerOpen()) {
      this.isMobileDrawerOpen.set(false);
      this.mobileDrawerOpenChange.emit(false);
    }

    if (item.handler) {
      item.handler();
    }
    this.itemClick.emit(item);
  }

  toggleMobileDrawer(event: MouseEvent): void {
    event.stopPropagation();
    const next = !this.isMobileDrawerOpen();
    this.isMobileDrawerOpen.set(next);
    this.mobileDrawerOpenChange.emit(next);
  }

  closeMobileDrawer(): void {
    if (this.isMobileDrawerOpen()) {
      this.isMobileDrawerOpen.set(false);
      this.mobileDrawerOpenChange.emit(false);
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const nativeEl = this.elementRef.nativeElement;
    if (!nativeEl.contains(event.target as Node)) {
      this.closeMenus();
    }
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    const activeMenu = this.activeMenuIndex();

    if (event.key === 'Escape') {
      if (activeMenu !== null) {
        this.closeMenus();
        event.preventDefault();
      } else if (this.isMobileDrawerOpen()) {
        this.closeMobileDrawer();
        event.preventDefault();
      }
      return;
    }

    if (activeMenu === null) {
      return;
    }

    const menuGroups = this.menus();
    const currentGroup = menuGroups[activeMenu];
    if (!currentGroup) return;

    const items = currentGroup.items;
    const currentItem = this.activeItemIndex();

    switch (event.key) {
      case 'ArrowRight': {
        event.preventDefault();
        const nextIndex = (activeMenu + 1) % menuGroups.length;
        this.activeMenuIndex.set(nextIndex);
        this.activeItemIndex.set(null);
        break;
      }
      case 'ArrowLeft': {
        event.preventDefault();
        const prevIndex = (activeMenu - 1 + menuGroups.length) % menuGroups.length;
        this.activeMenuIndex.set(prevIndex);
        this.activeItemIndex.set(null);
        break;
      }
      case 'ArrowDown': {
        event.preventDefault();
        const nonDividers = items.filter((it) => !it.isDivider);
        if (nonDividers.length === 0) break;
        const next =
          currentItem === null
            ? 0
            : (currentItem + 1) % items.length;
        this.activeItemIndex.set(next);
        break;
      }
      case 'ArrowUp': {
        event.preventDefault();
        const prev =
          currentItem === null
            ? items.length - 1
            : (currentItem - 1 + items.length) % items.length;
        this.activeItemIndex.set(prev);
        break;
      }
      case 'Enter':
      case ' ': {
        if (currentItem !== null && items[currentItem]) {
          event.preventDefault();
          this.onItemClick(items[currentItem]);
        }
        break;
      }
    }
  }
}
