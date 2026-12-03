import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { WorkspaceTab } from '@microtools/core';
import { WorkspaceTabStrip } from './workspace-tab-strip';

@Component({
  imports: [WorkspaceTabStrip],
  template: `
    <microtools-workspace-tab-strip
      [tabs]="tabs()"
      [activeTabId]="activeTabId()"
      (tabActivate)="onActivate($event)"
      (tabClose)="onClose($event)"
      (tabCloseOthers)="onCloseOthers($event)"
      (tabCloseToRight)="onCloseToRight($event)"
      (tabCloseAll)="onCloseAll()"
      (tabTogglePin)="onTogglePin($event)"
      (tabDuplicate)="onDuplicate($event)"
    />
  `,
})
class TestHostComponent {
  readonly tabs = signal<WorkspaceTab[]>([
    {
      id: 'tab-1',
      toolId: 'pinned-tool',
      title: 'Pinned Tool',
      icon: '📌',
      isPinned: true,
    },
    {
      id: 'tab-2',
      toolId: 'diff-studio',
      title: 'Diff Studio',
      icon: '📊',
      isPinned: false,
    },
    {
      id: 'tab-3',
      toolId: 'text-data-studio',
      title: 'Data Format Studio',
      icon: '🔄',
      isPinned: false,
    },
  ]);

  readonly activeTabId = signal<string | null>('tab-2');

  activatedId: string | null = null;
  closedId: string | null = null;
  closedOthersId: string | null = null;
  closedToRightId: string | null = null;
  closedAll = false;
  toggledPinId: string | null = null;
  duplicatedId: string | null = null;

  onActivate(id: string): void {
    this.activatedId = id;
  }

  onClose(id: string): void {
    this.closedId = id;
  }

  onCloseOthers(id: string): void {
    this.closedOthersId = id;
  }

  onCloseToRight(id: string): void {
    this.closedToRightId = id;
  }

  onCloseAll(): void {
    this.closedAll = true;
  }

  onTogglePin(id: string): void {
    this.toggledPinId = id;
  }

  onDuplicate(id: string): void {
    this.duplicatedId = id;
  }
}

describe('WorkspaceTabStrip Component', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let hostComponent: TestHostComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    hostComponent = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should render pinned and unpinned tabs with active indicators', () => {
    const compiled = fixture.nativeElement as HTMLElement;

    const pinnedTabs = compiled.querySelectorAll('.tab-section.pinned .tab-item');
    expect(pinnedTabs.length).toBe(1);

    const unpinnedTabs = compiled.querySelectorAll('.tab-section.unpinned .tab-item');
    expect(unpinnedTabs.length).toBe(2);
    expect(unpinnedTabs[0].classList.contains('active')).toBe(true);
    expect(unpinnedTabs[0].textContent).toContain('Diff Studio');
  });

  it('should emit tabActivate when a tab is clicked', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const secondUnpinned = compiled.querySelectorAll(
      '.tab-section.unpinned .tab-item',
    )[1] as HTMLElement;

    secondUnpinned.dispatchEvent(new MouseEvent('click'));
    fixture.detectChanges();

    expect(hostComponent.activatedId).toBe('tab-3');
  });

  it('should emit tabClose when close button is clicked or middle-clicked', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const closeBtn = compiled.querySelector('.tab-section.unpinned .tab-close-btn') as HTMLElement;

    closeBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(hostComponent.closedId).toBe('tab-2');

    // Middle-click (button 1)
    const tabEl = compiled.querySelectorAll('.tab-section.unpinned .tab-item')[0] as HTMLElement;
    tabEl.dispatchEvent(new MouseEvent('auxclick', { button: 1 }));
    fixture.detectChanges();
    expect(hostComponent.closedId).toBe('tab-2');
  });

  it('should open context menu on right-click and emit context actions', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const tabEl = compiled.querySelectorAll('.tab-section.unpinned .tab-item')[0] as HTMLElement;

    tabEl.dispatchEvent(new MouseEvent('contextmenu', { clientX: 100, clientY: 100 }));
    fixture.detectChanges();

    const contextMenu = document.querySelector('.tab-context-menu');
    expect(contextMenu).toBeTruthy();

    const duplicateBtn = Array.from(contextMenu?.querySelectorAll('.context-menu-item') || []).find(
      (b) => b.textContent?.includes('Duplicate Tab'),
    ) as HTMLElement;
    expect(duplicateBtn).toBeTruthy();

    duplicateBtn.dispatchEvent(new MouseEvent('click'));
    fixture.detectChanges();

    expect(hostComponent.duplicatedId).toBe('tab-2');
  });

  it('should toggle overflow dropdown menu on chevron button click', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const overflowBtn = compiled.querySelector('.overflow-btn') as HTMLElement;

    overflowBtn.dispatchEvent(new MouseEvent('click'));
    fixture.detectChanges();

    const dropdown = compiled.querySelector('.overflow-dropdown');
    expect(dropdown).toBeTruthy();
    expect(dropdown?.querySelectorAll('.overflow-item').length).toBe(3);
  });
});
