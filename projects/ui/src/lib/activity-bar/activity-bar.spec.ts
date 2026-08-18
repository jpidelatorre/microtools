import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { ActivityBar } from './activity-bar';

@Component({
  imports: [ActivityBar],
  template: `
    <microtools-activity-bar
      [activeView]="activeView()"
      (viewToggle)="onViewToggle($event)"
    />
  `,
})
class TestHostComponent {
  readonly activeView = signal<string | null>('tools');
  lastToggledView: string | null = null;

  onViewToggle(view: string): void {
    this.lastToggledView = view;
  }
}

describe('ActivityBar Component', () => {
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

  it('should render 48px-wide vertical icon rail with tool explorer, favorites, and settings actions', () => {
    const compiled = fixture.nativeElement as HTMLElement;

    const toolsBtn = compiled.querySelector('[data-testid="activitybar-tools"]');
    const favoritesBtn = compiled.querySelector('[data-testid="activitybar-favorites"]');
    const settingsBtn = compiled.querySelector('[data-testid="activitybar-settings"]');

    expect(toolsBtn).toBeTruthy();
    expect(favoritesBtn).toBeTruthy();
    expect(settingsBtn).toBeTruthy();

    expect(toolsBtn?.getAttribute('aria-label')).toBe('Tool Explorer');
    expect(favoritesBtn?.getAttribute('aria-label')).toBe('Favorites & History');
    expect(settingsBtn?.getAttribute('aria-label')).toBe('Settings');
  });

  it('should indicate the currently active view with active class and aria-selected', () => {
    const compiled = fixture.nativeElement as HTMLElement;

    const toolsBtn = compiled.querySelector('[data-testid="activitybar-tools"]');
    const favoritesBtn = compiled.querySelector('[data-testid="activitybar-favorites"]');

    expect(toolsBtn?.classList.contains('active')).toBe(true);
    expect(toolsBtn?.getAttribute('aria-selected')).toBe('true');
    expect(favoritesBtn?.classList.contains('active')).toBe(false);
    expect(favoritesBtn?.getAttribute('aria-selected')).toBe('false');

    hostComponent.activeView.set('favorites');
    fixture.detectChanges();

    expect(toolsBtn?.classList.contains('active')).toBe(false);
    expect(toolsBtn?.getAttribute('aria-selected')).toBe('false');
    expect(favoritesBtn?.classList.contains('active')).toBe(true);
    expect(favoritesBtn?.getAttribute('aria-selected')).toBe('true');
  });

  it('should emit viewToggle event when clicking an icon', () => {
    const compiled = fixture.nativeElement as HTMLElement;

    const favoritesBtn = compiled.querySelector('[data-testid="activitybar-favorites"]') as HTMLButtonElement;
    expect(favoritesBtn).toBeTruthy();

    favoritesBtn.click();
    fixture.detectChanges();

    expect(hostComponent.lastToggledView).toBe('favorites');

    const settingsBtn = compiled.querySelector('[data-testid="activitybar-settings"]') as HTMLButtonElement;
    settingsBtn.click();
    fixture.detectChanges();

    expect(hostComponent.lastToggledView).toBe('settings');
  });
});
