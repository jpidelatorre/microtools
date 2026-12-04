import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { PersistedTabState } from '@microtools/core';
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
      [pinnedToolIds]="pinnedToolIds()"
      [recentHistory]="recentHistory()"
      [openTabIds]="openTabIds()"
      [collapsedSections]="collapsedSections()"
      (toolSelect)="onToolSelect($event)"
      (togglePin)="onTogglePin($event)"
      (historySelect)="onHistorySelect($event)"
      (clearHistory)="onClearHistory()"
      (toggleSection)="onToggleSection($event)"
      (close)="onClose()"
    />
  `,
})
class TestHostComponent {
  readonly tools = signal<MicrotoolDefinition[]>(MOCK_TOOLS);
  readonly activeToolId = signal<string | null>('json-formatter');
  readonly pinnedToolIds = signal<string[]>(['json-formatter']);
  readonly recentHistory = signal<PersistedTabState[]>([
    {
      tabId: 'tab-1',
      toolId: 'diff-studio',
      title: 'Diff Studio',
      values: { originalText: 'alpha-preview', modifiedText: 'beta' },
      updatedAt: 1700000000000,
      inRecent: true,
    },
  ]);
  readonly openTabIds = signal<string[]>(['tab-1']);
  readonly collapsedSections = signal<string[]>([]);

  selectedTool: MicrotoolDefinition | null = null;
  selectedHistory: PersistedTabState | null = null;
  historyCleared = false;
  toggledPinId: string | null = null;
  toggledSections: string[] = [];
  closed = false;

  onToolSelect(tool: MicrotoolDefinition): void {
    this.selectedTool = tool;
  }

  onHistorySelect(entry: PersistedTabState): void {
    this.selectedHistory = entry;
  }

  onClearHistory(): void {
    this.historyCleared = true;
  }

  onTogglePin(id: string): void {
    this.toggledPinId = id;
  }

  onToggleSection(sectionId: string): void {
    this.toggledSections.push(sectionId);
    this.collapsedSections.update((curr) =>
      curr.includes(sectionId) ? curr.filter((s) => s !== sectionId) : [...curr, sectionId],
    );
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

  it('should render unified EXPLORER with FAVORITES, categories, and RECENT sections expanded by default', () => {
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('.sidebar-title')?.textContent?.trim()).toBe('EXPLORER');
    expect(compiled.querySelector('#explorer-heading-favorites')).toBeTruthy();
    expect(compiled.querySelectorAll('.category-header').length).toBe(2);
    expect(compiled.querySelector('[data-testid="recent-history-section"]')).toBeTruthy();

    expect(
      compiled.querySelector('[data-testid="favorite-tool-item-json-formatter"]'),
    ).toBeTruthy();
    const jsonTool = compiled.querySelector('[data-testid="tool-tree-item-json-formatter"]');
    expect(jsonTool).toBeTruthy();
    expect(jsonTool?.classList.contains('selected')).toBe(true);
    expect(jsonTool?.querySelector('.tool-item-select')?.getAttribute('aria-current')).toBe('page');
    expect(compiled.querySelector('[data-testid="history-item-0"]')).toBeTruthy();
  });

  it('should render empty-state copy when Favorites and Recent are empty', () => {
    hostComponent.pinnedToolIds.set([]);
    hostComponent.recentHistory.set([]);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('#explorer-section-favorites')?.textContent).toContain(
      'No favorites pinned yet.',
    );
    expect(compiled.querySelector('#explorer-section-recent')?.textContent).toContain(
      'No recent tool history yet.',
    );
  });

  it('should filter across Favorites, Categories, and Recent, hide empty sections, and auto-expand collapsed matches', () => {
    hostComponent.collapsedSections.set(['category:TEXT', 'section:recent']);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('[data-testid="tool-tree-item-diff-studio"]')).toBeNull();
    expect(compiled.querySelector('[data-testid="history-item-0"]')).toBeNull();

    const searchInput = compiled.querySelector('.search-input') as HTMLInputElement;
    searchInput.value = 'alpha-preview';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    // Recent matches preview text and temporarily auto-expands without mutating collapsedSections
    expect(compiled.querySelector('[data-testid="history-item-0"]')).toBeTruthy();
    expect(compiled.querySelector('#explorer-heading-favorites')).toBeNull();
    expect(hostComponent.collapsedSections()).toEqual(['category:TEXT', 'section:recent']);

    // Zero results across all sections
    searchInput.value = 'nonexistent-tool-xyz';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const statusEl = compiled.querySelector('[role="status"]');
    expect(statusEl?.textContent).toContain('No results found matching "nonexistent-tool-xyz"');
  });

  it('should select tool when clicking primary tool button', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const diffBtn = compiled.querySelector(
      '[data-testid="tool-tree-item-diff-studio"] .tool-item-select',
    ) as HTMLButtonElement;
    expect(diffBtn).toBeTruthy();

    diffBtn.click();
    fixture.detectChanges();

    expect(hostComponent.selectedTool?.id).toBe('diff-studio');
  });

  it('should emit toggleSection with namespaced IDs on section header click', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const textCategoryHeader = compiled.querySelector('.category-header') as HTMLButtonElement;
    textCategoryHeader.click();
    fixture.detectChanges();

    expect(hostComponent.toggledSections).toContain('category:TEXT');
    expect(compiled.querySelector('[data-testid="tool-tree-item-json-formatter"]')).toBeNull();

    textCategoryHeader.click();
    fixture.detectChanges();
    expect(compiled.querySelector('[data-testid="tool-tree-item-json-formatter"]')).toBeTruthy();
  });

  it('should emit togglePin event when clicking the favorite pin button', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const pinBtn = compiled.querySelector(
      '[data-testid="tool-tree-item-diff-studio"] .tool-item-pin',
    ) as HTMLButtonElement;
    expect(pinBtn).toBeTruthy();

    pinBtn.click();
    fixture.detectChanges();

    expect(hostComponent.toggledPinId).toBe('diff-studio');
  });

  it('should emit historySelect and clearHistory, keeping Clear visible when RECENT is collapsed', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const historyItem = compiled.querySelector('[data-testid="history-item-0"]') as HTMLElement;
    historyItem.click();
    fixture.detectChanges();
    expect(hostComponent.selectedHistory?.toolId).toBe('diff-studio');

    // Collapse RECENT; Clear button should remain visible as sibling button
    const recentHeader = compiled.querySelector('#explorer-heading-recent') as HTMLButtonElement;
    recentHeader.click();
    fixture.detectChanges();
    expect(compiled.querySelector('[data-testid="history-item-0"]')).toBeNull();

    const clearBtn = compiled.querySelector(
      '[data-testid="clear-history-btn"]',
    ) as HTMLButtonElement;
    expect(clearBtn).toBeTruthy();
    clearBtn.click();
    fixture.detectChanges();
    expect(hostComponent.historyCleared).toBe(true);
  });

  it('should show open-tab indicator and distinct Switch to vs Reopen tooltips in RECENT', () => {
    hostComponent.recentHistory.set([
      {
        tabId: 'tab-open',
        toolId: 'diff-studio',
        title: 'Diff Studio',
        values: { originalText: 'open-entry' },
        updatedAt: 1700000002000,
        inRecent: true,
      },
      {
        tabId: 'tab-closed',
        toolId: 'json-formatter',
        title: 'JSON Formatter',
        values: { sourceText: 'closed-entry' },
        updatedAt: 1700000001000,
        inRecent: true,
      },
    ]);
    hostComponent.openTabIds.set(['tab-open']);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const openBtn = compiled.querySelector('[data-testid="history-item-0"]') as HTMLButtonElement;
    const closedBtn = compiled.querySelector('[data-testid="history-item-1"]') as HTMLButtonElement;

    expect(openBtn.classList.contains('is-open')).toBe(true);
    expect(openBtn.title).toBe('Switch to Diff Studio');
    expect(openBtn.querySelector('[data-testid="history-open-indicator"]')).toBeTruthy();

    expect(closedBtn.classList.contains('is-open')).toBe(false);
    expect(closedBtn.title).toBe('Reopen JSON Formatter');
    expect(closedBtn.querySelector('[data-testid="history-open-indicator"]')).toBeNull();
  });
});
