import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import { WorkspaceWelcome } from './workspace-welcome';

@Component({
  imports: [WorkspaceWelcome],
  template: `
    <microtools-workspace-welcome
      [tools]="tools()"
      (toolSelect)="onToolSelect($event)"
    />
  `,
})
class TestHostComponent {
  readonly tools = signal<MicrotoolDefinition[]>([
    {
      id: 'diff-studio',
      name: 'Diff Studio',
      description: 'Side by side diff comparison',
      icon: '📊',
      category: 'text',
      tags: ['diff'],
      inputs: [],
      outputs: [],
      execute: async () => ({ output: '', isValid: true }),
    },
    {
      id: 'text-data-studio',
      name: 'Data Format Studio',
      description: 'JSON, YAML, XML converter',
      icon: '🔄',
      category: 'text',
      tags: ['json'],
      inputs: [],
      outputs: [],
      execute: async () => ({ output: '', isValid: true }),
    },
  ]);

  selectedToolId: string | null = null;

  onToolSelect(id: string): void {
    this.selectedToolId = id;
  }
}

describe('WorkspaceWelcome Component', () => {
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

  it('should render welcome title and quick launch cards', () => {
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('.welcome-title')?.textContent).toContain('Microtools IDE');

    const cards = compiled.querySelectorAll('.tool-card');
    expect(cards.length).toBe(2);
    expect(cards[0].textContent).toContain('Diff Studio');
    expect(cards[1].textContent).toContain('Data Format Studio');
  });

  it('should emit toolSelect when a tool card is clicked', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const firstCard = compiled.querySelectorAll('.tool-card')[0] as HTMLElement;

    firstCard.dispatchEvent(new MouseEvent('click'));
    fixture.detectChanges();

    expect(hostComponent.selectedToolId).toBe('diff-studio');
  });

  it('should render shortcuts quick reference list', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const shortcuts = compiled.querySelectorAll('.shortcut-item');

    expect(shortcuts.length).toBeGreaterThan(0);
    expect(compiled.textContent).toContain('Mod+P');
    expect(compiled.textContent).toContain('Mod+Shift+P');
  });
});
