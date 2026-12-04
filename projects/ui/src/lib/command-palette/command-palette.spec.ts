import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { CommandDefinition, PersistedTabState } from '@microtools/core';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import { CommandPalette } from './command-palette';

@Component({
  imports: [CommandPalette],
  template: `
    <microtools-command-palette
      [isOpen]="isOpen()"
      [initialQuery]="initialQuery()"
      [tools]="tools()"
      [commands]="commands()"
      [pinnedToolIds]="pinnedToolIds()"
      [recentHistory]="recentHistory()"
      (toolSelect)="onToolSelect($event)"
      (historySelect)="onHistorySelect($event)"
      (commandExecute)="onCommandExecute($event)"
      (close)="onClose()"
    />
  `,
})
class TestHostComponent {
  readonly isOpen = signal(true);
  readonly initialQuery = signal('');
  readonly pinnedToolIds = signal<string[]>([]);
  readonly recentHistory = signal<PersistedTabState[]>([]);

  readonly tools = signal<MicrotoolDefinition[]>([
    {
      id: 'text-data-studio',
      name: 'Data Format Studio',
      description: 'Format converter',
      icon: '🔄',
      category: 'text',
      tags: ['json', 'xml', 'yaml'],
      inputs: [],
      outputs: [],
      execute: async () => ({ output: '', isValid: true }),
    },
    {
      id: 'diff-studio',
      name: 'Diff Studio',
      description: 'Side by side diffing',
      icon: '📊',
      category: 'text',
      tags: ['diff', 'compare'],
      inputs: [],
      outputs: [],
      execute: async () => ({ output: '', isValid: true }),
    },
  ]);

  readonly commands = signal<CommandDefinition[]>([
    {
      id: 'workbench.action.toggleSidebar',
      title: 'Toggle Primary Side Bar',
      category: 'View',
      defaultHotkey: 'Mod+B',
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

  selectedToolId: string | null = null;
  selectedHistory: PersistedTabState | null = null;
  executedCommandId: string | null = null;
  closed = false;

  onToolSelect(id: string): void {
    this.selectedToolId = id;
  }

  onHistorySelect(entry: PersistedTabState): void {
    this.selectedHistory = entry;
  }

  onCommandExecute(id: string): void {
    this.executedCommandId = id;
  }

  onClose(): void {
    this.closed = true;
  }
}

describe('CommandPalette Component', () => {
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

  it('should render modal dialog when isOpen is true', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.palette-backdrop')).toBeTruthy();
    expect(compiled.querySelector('.palette-modal')).toBeTruthy();
  });

  it('should list all tools by default in tools mode', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const items = compiled.querySelectorAll('.palette-item');
    expect(items.length).toBe(2);
    expect(items[0].textContent).toContain('Data Format Studio');
    expect(items[1].textContent).toContain('Diff Studio');
  });

  it('should filter tools based on input query', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const input = compiled.querySelector('.palette-input') as HTMLInputElement;

    input.value = 'diff';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const items = compiled.querySelectorAll('.palette-item');
    expect(items.length).toBe(1);
    expect(items[0].textContent).toContain('Diff Studio');
  });

  it('should switch to commands mode when query starts with >', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const input = compiled.querySelector('.palette-input') as HTMLInputElement;

    input.value = '>toggle';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const items = compiled.querySelectorAll('.palette-item');
    expect(items.length).toBe(1);
    expect(items[0].textContent).toContain('Toggle Primary Side Bar');
  });

  it('should switch to shortcuts mode when query starts with ?', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const input = compiled.querySelector('.palette-input') as HTMLInputElement;

    input.value = '?';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const items = compiled.querySelectorAll('.palette-item');
    expect(items.length).toBe(2);
    expect(items[0].textContent).toContain('Mod+B');
    expect(items[1].textContent).toContain('Mod+,');
  });

  it('should navigate items with Arrow keys and select on Enter', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const input = compiled.querySelector('.palette-input') as HTMLInputElement;

    // Press ArrowDown to select index 1 (Diff Studio)
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    fixture.detectChanges();

    const items = compiled.querySelectorAll('.palette-item');
    expect(items[1].classList.contains('selected')).toBe(true);

    // Press Enter to select
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();

    expect(hostComponent.selectedToolId).toBe('diff-studio');
    expect(hostComponent.closed).toBe(true);
  });

  it('should emit close on Escape key or backdrop click', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const input = compiled.querySelector('.palette-input') as HTMLInputElement;

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(hostComponent.closed).toBe(true);

    hostComponent.closed = false;
    const backdrop = compiled.querySelector('.palette-backdrop') as HTMLElement;
    backdrop.dispatchEvent(new MouseEvent('click'));
    fixture.detectChanges();
    expect(hostComponent.closed).toBe(true);
  });

  it('should show grouped Pinned / Favorites, Recent History (top 5), and All Tools when query is empty, and flat fuzzy results with pin badges when typing', () => {
    hostComponent.pinnedToolIds.set(['diff-studio']);
    hostComponent.recentHistory.set(
      Array.from({ length: 7 }, (_, i) => ({
        tabId: `tab-${i + 1}`,
        toolId: 'text-data-studio',
        title: 'Data Format Studio',
        values: { sourceText: `entry-${i + 1}` },
        updatedAt: 1700000000000 + i * 1000,
        inRecent: true,
      })),
    );
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const groupHeaders = Array.from(compiled.querySelectorAll('.palette-group-header')).map((el) =>
      el.textContent?.trim(),
    );
    expect(groupHeaders).toEqual(['Pinned / Favorites', 'Recent History', 'All Tools']);

    // 1 pinned + 5 recent history + 2 all tools = 8 items
    const items = compiled.querySelectorAll('.palette-item');
    expect(items.length).toBe(8);

    // Click a history item -> emits historySelect
    (items[1] as HTMLElement).click();
    fixture.detectChanges();
    expect(hostComponent.selectedHistory?.values['sourceText']).toBe('entry-1');

    // Typing switches to flat relevance-sorted fuzzy results with pin badges retained
    const input = compiled.querySelector('.palette-input') as HTMLInputElement;
    input.value = 'diff';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(compiled.querySelectorAll('.palette-group-header').length).toBe(0);
    const filtered = compiled.querySelectorAll('.palette-item');
    expect(filtered.length).toBe(1);
    expect(filtered[0].textContent).toContain('Diff Studio');
    expect(filtered[0].querySelector('.item-pin-badge')).toBeTruthy();
  });
});
