import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { ToolHistoryEntry } from '@microtools/core';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import { ToolExplorer } from './tool-explorer';

const MOCK_TOOLS: MicrotoolDefinition[] = [
  {
    id: 'json-formatter',
    name: 'JSON Formatter',
    category: 'text',
    description: 'Format and beautify JSON data',
    icon: 'file-code',
    tags: ['json', 'format', 'beautify'],
    inputs: [],
    outputs: [],
    execute: () => ({ output: '', isValid: true }),
  },
  {
    id: 'diff-studio',
    name: 'Diff Studio',
    category: 'text',
    description: 'Compare side-by-side text diffs',
    icon: 'git-compare',
    tags: ['diff', 'compare'],
    inputs: [],
    outputs: [],
    execute: () => ({ output: '', isValid: true }),
  },
  {
    id: 'jwt-inspector',
    name: 'JWT Inspector',
    category: 'web',
    description: 'Decode and inspect JWT tokens',
    icon: 'key',
    tags: ['jwt', 'token', 'auth'],
    inputs: [],
    outputs: [],
    execute: () => ({ output: '', isValid: true }),
  },
];

@Component({
  imports: [ToolExplorer],
  template: `
    <microtools-tool-explorer
      [tools]="tools()"
      [activeToolId]="activeToolId()"
      [activeView]="activeView()"
      [pinnedToolIds]="pinnedToolIds()"
      [recentHistory]="recentHistory()"
      (toolSelect)="onToolSelect($event)"
      (togglePin)="onTogglePin($event)"
      (historySelect)="onHistorySelect($event)"
      (clearHistory)="onClearHistory()"
      (close)="onClose()"
    />
  `,
})
class TestHostComponent {
  readonly tools = signal<MicrotoolDefinition[]>(MOCK_TOOLS);
  readonly activeToolId = signal<string | null>('json-formatter');
  readonly activeView = signal<string>('tools');
  readonly pinnedToolIds = signal<string[]>(['json-formatter']);
  readonly recentHistory = signal<ToolHistoryEntry[]>([
    {
      id: 1,
      toolId: 'diff-studio',
      inputs: { originalText: 'a', modifiedText: 'b' },
      timestamp: 1700000000000,
    },
  ]);

  selectedTool: MicrotoolDefinition | null = null;
  selectedHistory: ToolHistoryEntry | null = null;
  historyCleared = false;
  toggledPinId: string | null = null;
  closed = false;

  onToolSelect(tool: MicrotoolDefinition): void {
    this.selectedTool = tool;
  }

  onHistorySelect(entry: ToolHistoryEntry): void {
    this.selectedHistory = entry;
  }

  onClearHistory(): void {
    this.historyCleared = true;
  }

  onTogglePin(id: string): void {
    this.toggledPinId = id;
  }

  onClose(): void {
    this.closed = true;
  }
}

describe('ToolExplorer Component', () => {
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

  it('should render categorized tool tree with categories and items', () => {
    const compiled = fixture.nativeElement as HTMLElement;

    const categoryHeaders = compiled.querySelectorAll('.category-header');
    expect(categoryHeaders.length).toBe(2); // 'text' and 'web'

    const jsonTool = compiled.querySelector('[data-testid="tool-tree-item-json-formatter"]');
    const diffTool = compiled.querySelector('[data-testid="tool-tree-item-diff-studio"]');
    const jwtTool = compiled.querySelector('[data-testid="tool-tree-item-jwt-inspector"]');

    expect(jsonTool).toBeTruthy();
    expect(diffTool).toBeTruthy();
    expect(jwtTool).toBeTruthy();
    expect(jsonTool?.classList.contains('selected')).toBe(true);
  });

  it('should filter tools instantly when typing in the search box', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const searchInput = compiled.querySelector('.search-input') as HTMLInputElement;
    expect(searchInput).toBeTruthy();

    searchInput.value = 'jwt';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const jsonTool = compiled.querySelector('[data-testid="tool-tree-item-json-formatter"]');
    const jwtTool = compiled.querySelector('[data-testid="tool-tree-item-jwt-inspector"]');

    expect(jsonTool).toBeNull();
    expect(jwtTool).toBeTruthy();
  });

  it('should select tool when clicked', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const diffTool = compiled.querySelector('[data-testid="tool-tree-item-diff-studio"]') as HTMLElement;
    expect(diffTool).toBeTruthy();

    diffTool.click();
    fixture.detectChanges();

    expect(hostComponent.selectedTool?.id).toBe('diff-studio');
  });

  it('should select tool when pressing Enter key', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const diffTool = compiled.querySelector('[data-testid="tool-tree-item-diff-studio"]') as HTMLElement;
    expect(diffTool).toBeTruthy();

    diffTool.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();

    expect(hostComponent.selectedTool?.id).toBe('diff-studio');
  });

  it('should toggle category collapse on header click', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const textCategoryHeader = compiled.querySelector('.category-header') as HTMLButtonElement;
    expect(textCategoryHeader).toBeTruthy();

    // Click to collapse
    textCategoryHeader.click();
    fixture.detectChanges();

    expect(compiled.querySelector('[data-testid="tool-tree-item-json-formatter"]')).toBeNull();

    // Click to expand
    textCategoryHeader.click();
    fixture.detectChanges();

    expect(compiled.querySelector('[data-testid="tool-tree-item-json-formatter"]')).toBeTruthy();
  });

  it('should emit togglePin event when clicking the favorite pin button', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const pinBtn = compiled.querySelector(
      '[data-testid="tool-tree-item-diff-studio"] .tool-item-pin'
    ) as HTMLButtonElement;
    expect(pinBtn).toBeTruthy();

    pinBtn.click();
    fixture.detectChanges();

    expect(hostComponent.toggledPinId).toBe('diff-studio');
  });

  it('should render only pinned tools in favorites view', () => {
    hostComponent.activeView.set('favorites');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const jsonTool = compiled.querySelector('[data-testid="tool-tree-item-json-formatter"]');
    const diffTool = compiled.querySelector('[data-testid="tool-tree-item-diff-studio"]');

    expect(jsonTool).toBeTruthy();
    expect(diffTool).toBeNull();
  });

  it('should render Recent History section in favorites view, emit historySelect on click, and emit clearHistory', () => {
    hostComponent.activeView.set('favorites');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const historySection = compiled.querySelector('[data-testid="recent-history-section"]');
    expect(historySection).toBeTruthy();

    const historyItem = compiled.querySelector('[data-testid="history-item-0"]') as HTMLElement;
    expect(historyItem).toBeTruthy();
    expect(historyItem.textContent).toContain('Diff Studio');

    historyItem.click();
    fixture.detectChanges();
    expect(hostComponent.selectedHistory?.toolId).toBe('diff-studio');
    expect(hostComponent.selectedHistory?.inputs['originalText']).toBe('a');

    const clearBtn = compiled.querySelector('[data-testid="clear-history-btn"]') as HTMLButtonElement;
    expect(clearBtn).toBeTruthy();
    clearBtn.click();
    fixture.detectChanges();
    expect(hostComponent.historyCleared).toBe(true);
  });
});
