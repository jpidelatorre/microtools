import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { StatusBarLanguageState } from '@microtools/core';
import { LanguageSelectorDialog } from './language-selector-dialog';

@Component({
  imports: [LanguageSelectorDialog],
  template: `
    <microtools-language-selector-dialog
      [isOpen]="isOpen()"
      [target]="target()"
      [languageState]="languageState()"
      (selectLanguage)="selected = $event"
      (close)="closed = true; isOpen.set(false)"
    />
  `,
})
class TestHostComponent {
  readonly isOpen = signal(true);
  readonly target = signal<'input' | 'output'>('input');
  readonly languageState = signal<StatusBarLanguageState>({
    mode: 'single',
    selected: 'auto',
    resolved: 'typescript',
    isAutoDetected: true,
  });

  selected: string | null = null;
  closed = false;
}

describe('LanguageSelectorDialog Component', () => {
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

  it('pins Auto-Detect first with resolved language in single mode and filters by fuzzy search', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const items = compiled.querySelectorAll('.lang-item');
    expect(items.length).toBeGreaterThan(10);
    expect(items[0].textContent).toContain('⚡ Auto-Detect (TypeScript)');
    expect(items[0].textContent).toContain('✓');

    const input = compiled.querySelector('.lang-input') as HTMLInputElement;
    input.value = 'rust';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const filtered = compiled.querySelectorAll('.lang-item');
    expect(filtered.length).toBeGreaterThan(0);
    expect(filtered[0].textContent).toContain('Rust');
    expect(filtered[0].textContent).toContain('rust');
  });

  it('supports keyboard navigation (ArrowDown, Enter, Escape)', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const input = compiled.querySelector('.lang-input') as HTMLInputElement;

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    fixture.detectChanges();

    const items = compiled.querySelectorAll('.lang-item');
    expect(items[1].classList.contains('selected')).toBe(true);

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();

    expect(host.selected).toBe('plaintext');
    expect(host.closed).toBe(true);
  });

  it('renders dual-mode input options and dual-mode output options without Auto-Detect', () => {
    host.languageState.set({
      mode: 'dual',
      inputParamId: 'sourceFormat',
      outputParamId: 'targetFormat',
      inputSelected: 'auto',
      inputResolved: 'json',
      isInputAutoDetected: true,
      outputSelected: 'same',
      outputResolved: 'json',
      inputOptions: [
        { id: 'auto', label: '⚡ Auto-Detect' },
        { id: 'json', label: 'JSON' },
        { id: 'yaml', label: 'YAML' },
      ],
      outputOptions: [
        { id: 'same', label: 'Same as Input' },
        { id: 'json', label: 'JSON' },
        { id: 'tree', label: 'Tree View' },
      ],
    });
    host.target.set('output');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const input = compiled.querySelector('.lang-input') as HTMLInputElement;
    expect(input.placeholder).toBe('Select output format...');

    const items = Array.from(compiled.querySelectorAll('.lang-item'));
    expect(items.some((el) => el.textContent?.includes('Auto-Detect'))).toBe(false);
    expect(items[0].textContent).toContain('Same as Input (JSON)');
    expect(items[2].textContent).toContain('Tree View');
  });
});
