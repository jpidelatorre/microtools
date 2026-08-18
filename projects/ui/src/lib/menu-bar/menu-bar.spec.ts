import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MenuGroup, MenuItem } from '@microtools/core';
import { MenuBar } from './menu-bar';

@Component({
  imports: [MenuBar],
  template: `
    <microtools-menu-bar
      [menus]="menus()"
      [isMobile]="isMobile()"
      [title]="'Microtools IDE'"
      (itemClick)="onItemClick($event)"
      (shareClick)="onShareClick()"
      (settingsClick)="onSettingsClick()"
    />
  `,
})
class TestHostComponent {
  readonly hasOpenTabs = signal(true);
  readonly canUndo = signal(false);
  readonly isMobile = signal(false);

  readonly fileHandlerSpy = vi.fn();
  readonly editHandlerSpy = vi.fn();

  readonly menus = signal<MenuGroup[]>([
    {
      id: 'file',
      label: 'File',
      items: [
        {
          id: 'file.newTab',
          label: 'New Tab',
          hotkey: 'Mod+P',
          handler: this.fileHandlerSpy,
        },
        {
          id: 'file.closeTab',
          label: 'Close Tab',
          hotkey: 'Mod+W',
          isEnabled: () => this.hasOpenTabs(),
        },
        { id: 'file.div1', label: '', isDivider: true },
        {
          id: 'file.settings',
          label: 'Settings',
          hotkey: 'Mod+,',
        },
      ],
    },
    {
      id: 'edit',
      label: 'Edit',
      items: [
        {
          id: 'edit.undo',
          label: 'Undo',
          hotkey: 'Mod+Z',
          isEnabled: () => this.canUndo(),
          handler: this.editHandlerSpy,
        },
      ],
    },
    {
      id: 'tools',
      label: 'Tools',
      items: [
        { id: 'tools.diff', label: 'Diff Studio', icon: 'git-compare' },
      ],
    },
    {
      id: 'view',
      label: 'View',
      items: [
        { id: 'view.sidebar', label: 'Toggle Primary Side Bar', hotkey: 'Mod+B' },
      ],
    },
    {
      id: 'help',
      label: 'Help',
      items: [
        { id: 'help.shortcuts', label: 'Keyboard Shortcuts', hotkey: '?' },
      ],
    },
  ]);

  clickedItem: MenuItem | null = null;
  shareClicked = false;
  settingsClicked = false;

  onItemClick(item: MenuItem): void {
    this.clickedItem = item;
  }

  onShareClick(): void {
    this.shareClicked = true;
  }

  onSettingsClick(): void {
    this.settingsClicked = true;
  }
}

describe('MenuBar Component', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let host: TestHostComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should render all 5 top-level desktop menus in menubar', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const topButtons = compiled.querySelectorAll('.top-menu-btn');

    expect(topButtons.length).toBe(5);
    expect(topButtons[0].textContent?.trim()).toBe('File');
    expect(topButtons[1].textContent?.trim()).toBe('Edit');
    expect(topButtons[2].textContent?.trim()).toBe('Tools');
    expect(topButtons[3].textContent?.trim()).toBe('View');
    expect(topButtons[4].textContent?.trim()).toBe('Help');
  });

  it('should open dropdown popup on click and evaluate dynamic isEnabled signals', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const fileBtn = compiled.querySelectorAll('.top-menu-btn')[0] as HTMLElement;

    // Click File menu
    fileBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    const dropdown = compiled.querySelector('.menu-dropdown');
    expect(dropdown).toBeTruthy();

    const items = dropdown?.querySelectorAll('.menu-item-btn') || [];
    expect(items.length).toBe(3); // 3 items + 1 divider

    // Close Tab is enabled because hasOpenTabs is true
    expect(items[1].classList.contains('disabled')).toBe(false);
    expect(items[1].getAttribute('aria-disabled')).toBe('false');

    // Change hasOpenTabs to false
    host.hasOpenTabs.set(false);
    fixture.detectChanges();

    expect(items[1].classList.contains('disabled')).toBe(true);
    expect(items[1].getAttribute('aria-disabled')).toBe('true');
  });

  it('should execute command handler and emit itemClick on enabled item selection', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const fileBtn = compiled.querySelectorAll('.top-menu-btn')[0] as HTMLElement;

    fileBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    const dropdown = compiled.querySelector('.menu-dropdown');
    const firstItem = dropdown?.querySelectorAll('.menu-item-btn')[0] as HTMLElement;

    firstItem.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    expect(host.fileHandlerSpy).toHaveBeenCalledTimes(1);
    expect(host.clickedItem?.id).toBe('file.newTab');
    expect(compiled.querySelector('.menu-dropdown')).toBeNull(); // Menu closed
  });

  it('should prevent execution when clicking a disabled menu item', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const editBtn = compiled.querySelectorAll('.top-menu-btn')[1] as HTMLElement;

    editBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    const dropdown = compiled.querySelector('.menu-dropdown');
    const undoItem = dropdown?.querySelector('.menu-item-btn') as HTMLElement;

    expect(undoItem.classList.contains('disabled')).toBe(true);

    undoItem.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    expect(host.editHandlerSpy).not.toHaveBeenCalled();
  });

  it('should support keyboard navigation between menus and items', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const fileBtn = compiled.querySelectorAll('.top-menu-btn')[0] as HTMLElement;

    fileBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    // ArrowRight switches to Edit menu
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    fixture.detectChanges();

    expect(compiled.querySelector('.menu-dropdown')?.getAttribute('aria-label')).toBe('Edit Menu');

    // ArrowDown navigates item
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    fixture.detectChanges();

    // Escape closes dropdown
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();

    expect(compiled.querySelector('.menu-dropdown')).toBeNull();
  });

  it('should render mobile hamburger button and slide-out sheet drawer on mobile viewports', () => {
    host.isMobile.set(true);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.desktop-menus')).toBeNull();

    const hamburgerBtn = compiled.querySelector('.mobile-hamburger-btn') as HTMLElement;
    expect(hamburgerBtn).toBeTruthy();

    hamburgerBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    const drawer = document.querySelector('.mobile-drawer-sheet');
    expect(drawer).toBeTruthy();
    expect(drawer?.textContent).toContain('File');
    expect(drawer?.textContent).toContain('Tools');
  });
});
