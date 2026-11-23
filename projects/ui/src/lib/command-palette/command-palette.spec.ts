import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { CommandDefinition } from '@microtools/core';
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
      (toolSelect)="onToolSelect($event)"
      (commandExecute)="onCommandExecute($event)"
      (close)="onClose()"
    />
  `,
})
class TestHostComponent {
  readonly isOpen = signal(true);
  readonly initialQuery = signal('');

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
  executedCommandId: string | null = null;
  closed = false;

  onToolSelect(id: string): void {
    this.selectedToolId = id;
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
});
