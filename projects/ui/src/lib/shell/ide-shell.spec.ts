import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { DeviceTier } from '@microtools/core';
import { IdeShell } from './ide-shell';

@Component({
  imports: [IdeShell],
  template: `
    <microtools-ide-shell
      [sidebarVisible]="sidebarVisible()"
      [auxiliaryVisible]="auxiliaryVisible()"
      [sidebarWidth]="sidebarWidth()"
      [auxiliaryHeight]="auxiliaryHeight()"
      [deviceTier]="deviceTier()"
      [isMobile]="isMobile()"
      [isTablet]="isTablet()"
      (sidebarResize)="onSidebarResize($event)"
      (sidebarCollapseToggle)="onSidebarCollapseToggle()"
      (auxiliaryResize)="onAuxiliaryResize($event)"
      (auxiliaryCollapseToggle)="onAuxiliaryCollapseToggle()"
      (backdropClick)="onBackdropClick()"
      (auxiliaryBackdropClick)="onAuxiliaryBackdropClick()"
    >
      <div slot="menu" data-testid="menu-content">Menu Bar Content</div>
      <div slot="activitybar" data-testid="activitybar-content">Activity Bar Content</div>
      <div slot="sidebar" data-testid="sidebar-content">Sidebar Content</div>
      <div slot="workspace" data-testid="workspace-content">Workspace Content</div>
      <div slot="auxiliary" data-testid="auxiliary-content">Auxiliary Content</div>
      <div slot="statusbar" data-testid="statusbar-content">Status Bar Content</div>
    </microtools-ide-shell>
  `,
})
class TestHostComponent {
  readonly sidebarVisible = signal(true);
  readonly auxiliaryVisible = signal(false);
  readonly sidebarWidth = signal(260);
  readonly auxiliaryHeight = signal(160);
  readonly deviceTier = signal<DeviceTier>('desktop');
  readonly isMobile = signal(false);
  readonly isTablet = signal(false);

  lastSidebarResize: number | null = null;
  lastAuxiliaryResize: number | null = null;
  sidebarToggleCalled = false;
  auxiliaryToggleCalled = false;
  backdropClickCalled = false;
  auxiliaryBackdropClickCalled = false;

  onSidebarResize(width: number): void {
    this.lastSidebarResize = width;
  }

  onSidebarCollapseToggle(): void {
    this.sidebarToggleCalled = true;
  }

  onAuxiliaryResize(height: number): void {
    this.lastAuxiliaryResize = height;
  }

  onAuxiliaryCollapseToggle(): void {
    this.auxiliaryToggleCalled = true;
  }

  onBackdropClick(): void {
    this.backdropClickCalled = true;
  }

  onAuxiliaryBackdropClick(): void {
    this.auxiliaryBackdropClickCalled = true;
  }
}

describe('IdeShell Component', () => {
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

  it('should render all 6 named grid panels with semantic ARIA roles and landmarks', () => {
    const compiled = fixture.nativeElement as HTMLElement;

    const menu = compiled.querySelector('.ide-menu');
    const activitybar = compiled.querySelector('.ide-activitybar');
    const sidebar = compiled.querySelector('.ide-sidebar');
    const workspace = compiled.querySelector('.ide-workspace');
    const auxiliary = compiled.querySelector('.ide-auxiliary');
    const statusbar = compiled.querySelector('.ide-statusbar');

    expect(menu).toBeTruthy();
    expect(menu?.getAttribute('role')).toBe('banner');
    expect(menu?.getAttribute('aria-label')).toBe('Menu Bar');

    expect(activitybar).toBeTruthy();
    expect(activitybar?.getAttribute('role')).toBe('navigation');
    expect(activitybar?.getAttribute('aria-label')).toBe('Activity Bar');

    expect(sidebar).toBeTruthy();
    expect(sidebar?.getAttribute('role')).toBe('complementary');
    expect(sidebar?.getAttribute('aria-label')).toBe('Primary Side Bar');

    expect(workspace).toBeTruthy();
    expect(workspace?.getAttribute('role')).toBe('main');
    expect(workspace?.getAttribute('aria-label')).toBe('Workspace');

    expect(auxiliary).toBeTruthy();
    expect(auxiliary?.getAttribute('role')).toBe('region');
    expect(auxiliary?.getAttribute('aria-label')).toBe('Auxiliary Panel');

    expect(statusbar).toBeTruthy();
    expect(statusbar?.getAttribute('role')).toBe('contentinfo');
    expect(statusbar?.getAttribute('aria-label')).toBe('Status Bar');
  });

  it('should project slotted content into respective panel regions', () => {
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('.ide-menu [data-testid="menu-content"]')).toBeTruthy();
    expect(compiled.querySelector('.ide-activitybar [data-testid="activitybar-content"]')).toBeTruthy();
    expect(compiled.querySelector('.ide-sidebar [data-testid="sidebar-content"]')).toBeTruthy();
    expect(compiled.querySelector('.ide-workspace [data-testid="workspace-content"]')).toBeTruthy();
    expect(compiled.querySelector('.ide-auxiliary [data-testid="auxiliary-content"]')).toBeTruthy();
    expect(compiled.querySelector('.ide-statusbar [data-testid="statusbar-content"]')).toBeTruthy();
  });

  it('should handle sidebar visibility toggle and update classes and ARIA attributes', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const container = compiled.querySelector('.ide-container');
    const sidebar = compiled.querySelector('.ide-sidebar');

    expect(container?.classList.contains('sidebar-hidden')).toBe(false);
    expect(sidebar?.getAttribute('aria-hidden')).toBe('false');

    hostComponent.sidebarVisible.set(false);
    fixture.detectChanges();

    expect(container?.classList.contains('sidebar-hidden')).toBe(true);
    expect(sidebar?.getAttribute('aria-hidden')).toBe('true');
  });

  it('should handle auxiliary panel visibility toggle', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const container = compiled.querySelector('.ide-container');
    const auxiliary = compiled.querySelector('.ide-auxiliary');

    expect(container?.classList.contains('auxiliary-hidden')).toBe(true);
    expect(auxiliary?.getAttribute('aria-hidden')).toBe('true');

    hostComponent.auxiliaryVisible.set(true);
    fixture.detectChanges();

    expect(container?.classList.contains('auxiliary-hidden')).toBe(false);
    expect(auxiliary?.getAttribute('aria-hidden')).toBe('false');
  });

  it('should dynamically apply custom sidebarWidth and auxiliaryHeight styles', () => {
    hostComponent.sidebarWidth.set(320);
    hostComponent.auxiliaryHeight.set(220);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const container = compiled.querySelector('.ide-container') as HTMLElement;

    expect(container.style.getPropertyValue('--ide-sidebar-width')).toBe('320px');
    expect(container.style.getPropertyValue('--ide-auxiliary-height')).toBe('220px');
  });

  it('should apply mobile and tablet layout classes and render backdrops', () => {
    // Desktop mode
    hostComponent.deviceTier.set('desktop');
    hostComponent.isMobile.set(false);
    hostComponent.isTablet.set(false);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const container = compiled.querySelector('.ide-container');
    expect(container?.classList.contains('tier-desktop')).toBe(true);
    expect(compiled.querySelector('.ide-sidebar-backdrop')).toBeFalsy();

    // Tablet mode with sidebar visible -> renders overlay backdrop
    hostComponent.deviceTier.set('tablet');
    hostComponent.isTablet.set(true);
    hostComponent.sidebarVisible.set(true);
    fixture.detectChanges();

    expect(container?.classList.contains('tier-tablet')).toBe(true);
    const backdrop = compiled.querySelector('.ide-sidebar-backdrop') as HTMLElement;
    expect(backdrop).toBeTruthy();

    backdrop.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(hostComponent.backdropClickCalled).toBe(true);

    // Mobile mode with auxiliary visible -> renders auxiliary bottom sheet backdrop
    hostComponent.deviceTier.set('mobile');
    hostComponent.isTablet.set(false);
    hostComponent.isMobile.set(true);
    hostComponent.auxiliaryVisible.set(true);
    fixture.detectChanges();

    expect(container?.classList.contains('tier-mobile')).toBe(true);
    const auxBackdrop = compiled.querySelector('.ide-auxiliary-backdrop') as HTMLElement;
    expect(auxBackdrop).toBeTruthy();

    auxBackdrop.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(hostComponent.auxiliaryBackdropClickCalled).toBe(true);
  });

  it('should render vertical splitter and forward events', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const sidebarSplitter = compiled.querySelector('.ide-sidebar-splitter');
    expect(sidebarSplitter).toBeTruthy();

    const separator = sidebarSplitter?.querySelector('[role="separator"]') as HTMLElement;
    expect(separator).toBeTruthy();

    separator.dispatchEvent(new MouseEvent('dblclick'));
    fixture.detectChanges();

    expect(hostComponent.sidebarToggleCalled).toBe(true);
  });
});
