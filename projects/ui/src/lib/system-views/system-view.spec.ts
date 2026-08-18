import 'fake-indexeddb/auto';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  CommandDefinition,
  StorageService,
  SystemViewType,
  ThemeService,
} from '@microtools/core';
import { SystemView } from './system-view';

@Component({
  imports: [SystemView],
  template: `
    <microtools-system-view
      [view]="view()"
      [commands]="commands()"
      (openTool)="onOpenTool($event)"
    />
  `,
})
class TestHostComponent {
  readonly view = signal<SystemViewType>('settings');
  readonly commands = signal<CommandDefinition[]>([
    {
      id: 'workbench.action.quickOpen',
      title: 'Quick Open Tools',
      category: 'Tools',
      defaultHotkey: 'Mod+P',
      scope: 'global',
      handler: () => {},
    },
    {
      id: 'workbench.action.openSettings',
      title: 'Open Settings',
      category: 'Settings',
      defaultHotkey: 'Mod+,',
      scope: 'global',
      handler: () => {},
    },
  ]);

  openedToolId: string | null = null;

  onOpenTool(toolId: string): void {
    this.openedToolId = toolId;
  }
}

describe('SystemView Component', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let host: TestHostComponent;
  let themeService: ThemeService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [ThemeService, StorageService],
    }).compileComponents();

    themeService = TestBed.inject(ThemeService);
    fixture = TestBed.createComponent(TestHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should render Settings view and allow switching theme', () => {
    host.view.set('settings');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Workspace Settings');

    const themeCards = compiled.querySelectorAll('.theme-card');
    expect(themeCards.length).toBe(4);

    const lightCard = themeCards[1] as HTMLElement;
    lightCard.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    expect(themeService.theme()).toBe('vs-light');
  });

  it('should render About view with privacy & architecture guarantees', () => {
    host.view.set('about');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('About Microtools IDE');
    expect(compiled.textContent).toContain('100% Client-Side Privacy');
    expect(compiled.textContent).toContain('Zero-Server State Sharing');
  });

  it('should render Documentation view and emit openTool on launcher click', () => {
    host.view.set('docs');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Documentation & Feature Guides');

    const launchBtn = compiled.querySelector('.doc-launch-btn') as HTMLElement;
    launchBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    expect(host.openedToolId).toBe('text-data-studio');
  });

  it('should render Shortcuts view and filter commands by search query', () => {
    host.view.set('shortcuts');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Keyboard Shortcuts Reference');

    const rows = compiled.querySelectorAll('.shortcuts-table tbody tr');
    expect(rows.length).toBe(2);

    const searchInput = compiled.querySelector('.shortcuts-search-input') as HTMLInputElement;
    searchInput.value = 'Settings';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const filteredRows = compiled.querySelectorAll('.shortcuts-table tbody tr');
    expect(filteredRows.length).toBe(1);
    expect(filteredRows[0].textContent).toContain('Open Settings');
  });
});
