import 'fake-indexeddb/auto';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  LanguageSelectionService,
  LayoutService,
  TabStateRegistryService,
  ToolExecutionService,
  ToolRegistryService,
  WorkspaceSessionService,
} from '@microtools/core';
import { MonacoDiff, MonacoLoaderService, provideMonacoLanguages } from '@microtools/ui';
import { diffStudio } from './diff-studio';
import { DiffStudioWorkspace, diffStudioUi } from './diff-studio-workspace';

describe('DiffStudioWorkspace', () => {
  let fixture: ComponentFixture<DiffStudioWorkspace>;
  let component: DiffStudioWorkspace;
  let execution: ToolExecutionService;
  let languageSelection: LanguageSelectionService;
  let layout: LayoutService;
  let session: WorkspaceSessionService;
  let loadMonacoImpl: () => Promise<unknown>;

  beforeEach(async () => {
    localStorage.clear();
    loadMonacoImpl = () => new Promise(() => {});
    await TestBed.configureTestingModule({
      imports: [DiffStudioWorkspace],
      providers: [
        {
          provide: MonacoLoaderService,
          useValue: {
            loadMonaco: vi.fn(() => loadMonacoImpl()),
            getLanguageContributions: vi.fn(() => [{ id: 'toml', aliases: ['TOML'] }]),
          },
        },
        provideMonacoLanguages({
          id: 'toml',
          aliases: ['TOML'],
          monarchLanguage: { tokenizer: { root: [] } },
        }),
      ],
    }).compileComponents();

    execution = TestBed.inject(ToolExecutionService);
    languageSelection = TestBed.inject(LanguageSelectionService);
    layout = TestBed.inject(LayoutService);
    session = TestBed.inject(WorkspaceSessionService);
    layout.setViewportWidth(1280);
    execution.loadTool(diffStudio, {
      originalText: 'const a = 1;\nconst b = 2;',
      modifiedText: 'const a = 1;\nconst b = 3;\nconst c = 4;',
    });

    fixture = TestBed.createComponent(DiffStudioWorkspace);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should register diffStudioUi with DiffStudioWorkspace as workspaceComponent', () => {
    expect(diffStudioUi.toolId).toBe(diffStudio.id);
    expect(diffStudioUi.workspaceComponent).toBe(DiffStudioWorkspace);
  });

  it('should render a single bidirectional editable MonacoDiff and persist edits to ToolExecutionService', () => {
    const diffDes = fixture.debugElement.queryAll(By.directive(MonacoDiff));
    expect(diffDes.length).toBe(1);

    const diffComp = diffDes[0].componentInstance as MonacoDiff;
    expect(diffComp.readOnly()).toBe(false);
    expect(diffComp.language()).toBe(languageSelection.inputLanguage());
    expect(diffComp.ignoreTrimWhitespace()).toBe(false);

    diffComp.original.set('edited original');
    diffComp.modified.set('edited modified');
    fixture.detectChanges();

    expect(execution.values()['originalText']).toBe('edited original');
    expect(execution.values()['modifiedText']).toBe('edited modified');
  });

  it('should not render toolbar Diff language select and should bind MonacoDiff language and useNativeFallback to Status Bar state', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('select[aria-label="Diff language"]')).toBeNull();

    const diffComp = fixture.debugElement.query(By.directive(MonacoDiff))
      .componentInstance as MonacoDiff;

    languageSelection.setSelectedLanguage('toml');
    fixture.detectChanges();
    expect(diffComp.language()).toBe('toml');

    session.setActiveEditorMode('plain');
    fixture.detectChanges();
    expect(diffComp.useNativeFallback()).toBe(true);
  });

  it('should toggle Side-by-Side / Inline on desktop and hide/force Inline on mobile (< 768px)', () => {
    const el = fixture.nativeElement as HTMLElement;
    const diffComp = fixture.debugElement.query(By.directive(MonacoDiff))
      .componentInstance as MonacoDiff;

    const viewToggle = el.querySelector(
      'button[data-testid="toggle-inline-view"]',
    ) as HTMLButtonElement | null;
    expect(viewToggle).toBeTruthy();
    expect(diffComp.renderSideBySide()).toBe(true);

    viewToggle!.click();
    fixture.detectChanges();
    expect(execution.values()['inlineView']).toBe(true);
    expect(diffComp.renderSideBySide()).toBe(false);

    viewToggle!.click();
    fixture.detectChanges();
    expect(execution.values()['inlineView']).toBe(false);
    expect(diffComp.renderSideBySide()).toBe(true);

    // Switch to mobile viewport (< 768px)
    layout.setViewportWidth(375);
    fixture.detectChanges();
    expect(el.querySelector('button[data-testid="toggle-inline-view"]')).toBeNull();
    expect(diffComp.renderSideBySide()).toBe(false);
  });

  it('should track 1-based hunk counter, navigate with buttons and F7/Shift+F7, and announce via aria-live', () => {
    const el = fixture.nativeElement as HTMLElement;
    const diffComp = fixture.debugElement.query(By.directive(MonacoDiff))
      .componentInstance as MonacoDiff;

    const nextSpy = vi.spyOn(diffComp, 'nextChange');
    const prevSpy = vi.spyOn(diffComp, 'prevChange');

    // Simulate Monaco reporting 3 hunks
    diffComp.diffMetrics.set({ added: 4, removed: 2, changesCount: 3 });
    diffComp.diffMetricsChange.emit({ added: 4, removed: 2, changesCount: 3 });
    fixture.detectChanges();

    const counter = el.querySelector('.hunk-counter');
    expect(counter?.textContent?.trim()).toBe('1 / 3');
    expect(el.querySelector('.stat-badge.added')?.textContent?.trim()).toBe('+4 Added');
    expect(el.querySelector('.stat-badge.removed')?.textContent?.trim()).toBe('-2 Removed');

    const nextBtn = el.querySelector('button[data-testid="next-hunk"]') as HTMLButtonElement;
    const prevBtn = el.querySelector('button[data-testid="prev-hunk"]') as HTMLButtonElement;

    nextBtn.click();
    fixture.detectChanges();
    expect(nextSpy).toHaveBeenCalledTimes(1);
    expect(counter?.textContent?.trim()).toBe('2 / 3');
    expect(el.querySelector('[aria-live="polite"]')?.textContent).toContain('Change 2 of 3');

    // F7 shortcut -> Next
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F7' }));
    fixture.detectChanges();
    expect(nextSpy).toHaveBeenCalledTimes(2);
    expect(counter?.textContent?.trim()).toBe('3 / 3');

    // Shift+F7 shortcut -> Prev
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F7', shiftKey: true }));
    fixture.detectChanges();
    expect(prevSpy).toHaveBeenCalledTimes(1);
    expect(counter?.textContent?.trim()).toBe('2 / 3');

    prevBtn.click();
    fixture.detectChanges();
    expect(counter?.textContent?.trim()).toBe('1 / 3');
  });

  it('should enter read-only Filtered View without mutating raw inputs and restore editability + focus on Clear Filters to Edit', () => {
    execution.loadTool(diffStudio, {
      originalText: 'HELLO   WORLD',
      modifiedText: 'hello world',
    });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const diffComp = fixture.debugElement.query(By.directive(MonacoDiff))
      .componentInstance as MonacoDiff;
    const focusSpy = vi.spyOn(diffComp, 'focus');

    expect(el.querySelector('.filtered-view-banner')).toBeNull();

    // Activate Ignore Casing & Collapse Whitespace
    const collapseCheckbox = el.querySelector(
      'input[type="checkbox"][data-filter-id="collapseWhitespace"]',
    ) as HTMLInputElement;
    const caseCheckbox = el.querySelector(
      'input[type="checkbox"][data-filter-id="ignoreCase"]',
    ) as HTMLInputElement;

    collapseCheckbox.checked = true;
    collapseCheckbox.dispatchEvent(new Event('change'));
    caseCheckbox.checked = true;
    caseCheckbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    // Raw inputs untouched
    expect(execution.values()['originalText']).toBe('HELLO   WORLD');
    expect(execution.values()['modifiedText']).toBe('hello world');

    // MonacoDiff is read-only and displays preprocessed texts
    expect(diffComp.readOnly()).toBe(true);
    expect(diffComp.original()).toBe('hello world');
    expect(diffComp.modified()).toBe('hello world');

    // Filtered View banner rendered
    const banner = el.querySelector('.filtered-view-banner');
    expect(banner).toBeTruthy();
    expect(banner?.textContent).toContain('Collapse Whitespace');
    expect(banner?.textContent).toContain('Ignore Casing');

    const clearFiltersBtn = el.querySelector(
      'button[data-testid="clear-filters-btn"]',
    ) as HTMLButtonElement;
    expect(clearFiltersBtn).toBeTruthy();

    clearFiltersBtn.click();
    fixture.detectChanges();

    expect(diffComp.readOnly()).toBe(false);
    expect(diffComp.original()).toBe('HELLO   WORLD');
    expect(el.querySelector('.filtered-view-banner')).toBeNull();
    expect(focusSpy).toHaveBeenCalledTimes(1);
  });

  it('should export unified .patch of the currently displayed comparison (raw vs filtered)', async () => {
    const writeTextSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextSpy },
      configurable: true,
    });

    execution.loadTool(diffStudio, {
      originalText: 'HELLO',
      modifiedText: 'hello',
    });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const copyBtn = el.querySelector('button[data-testid="copy-patch"]') as HTMLButtonElement;

    // Raw comparison has -HELLO / +hello
    copyBtn.click();
    await Promise.resolve();
    fixture.detectChanges();

    expect(writeTextSpy).toHaveBeenCalledTimes(1);
    const rawPatch = writeTextSpy.mock.calls[0][0] as string;
    expect(rawPatch).toContain('-HELLO');
    expect(rawPatch).toContain('+hello');

    // Enable Ignore Casing -> filtered comparison has no diff hunks
    const caseCheckbox = el.querySelector(
      'input[type="checkbox"][data-filter-id="ignoreCase"]',
    ) as HTMLInputElement;
    caseCheckbox.checked = true;
    caseCheckbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    copyBtn.click();
    await Promise.resolve();
    fixture.detectChanges();

    expect(writeTextSpy).toHaveBeenCalledTimes(2);
    const filteredPatch = writeTextSpy.mock.calls[1][0] as string;
    expect(filteredPatch).not.toContain('-HELLO');
    expect(filteredPatch).not.toContain('+hello');
  });

  it('should support Swap, Clear, non-destructive ignoreTrimWhitespace, and mobile Filters (N) disclosure', () => {
    const el = fixture.nativeElement as HTMLElement;
    const diffComp = fixture.debugElement.query(By.directive(MonacoDiff))
      .componentInstance as MonacoDiff;

    // Non-destructive ignoreTrimWhitespace keeps editor editable
    const trimWsCheckbox = el.querySelector(
      'input[type="checkbox"][data-testid="ignore-trim-whitespace"]',
    ) as HTMLInputElement;
    trimWsCheckbox.checked = true;
    trimWsCheckbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(execution.values()['ignoreTrimWhitespace']).toBe(true);
    expect(diffComp.ignoreTrimWhitespace()).toBe(true);
    expect(diffComp.readOnly()).toBe(false);
    expect(el.querySelector('.filtered-view-banner')).toBeNull();

    // Swap
    const swapBtn = el.querySelector('button[data-testid="swap-diff"]') as HTMLButtonElement;
    swapBtn.click();
    fixture.detectChanges();
    expect(execution.values()['originalText']).toBe('const a = 1;\nconst b = 3;\nconst c = 4;');
    expect(execution.values()['modifiedText']).toBe('const a = 1;\nconst b = 2;');

    // Clear
    const clearBtn = el.querySelector('button[data-testid="clear-diff"]') as HTMLButtonElement;
    clearBtn.click();
    fixture.detectChanges();
    expect(execution.values()['originalText']).toBe('');
    expect(execution.values()['modifiedText']).toBe('');

    // Mobile Filters (N) disclosure
    layout.setViewportWidth(375);
    fixture.detectChanges();
    const disclosure = el.querySelector(
      'button[data-testid="mobile-filters-toggle"]',
    ) as HTMLButtonElement | null;
    expect(disclosure).toBeTruthy();
    expect(disclosure?.getAttribute('aria-expanded')).toBe('false');

    disclosure!.click();
    fixture.detectChanges();
    expect(disclosure?.getAttribute('aria-expanded')).toBe('true');
  });

  it('should save and restore Monaco diffEditorViewState via TabStateRegistryService on Workspace Tab switches', async () => {
    fixture.destroy();
    const registry = TestBed.inject(ToolRegistryService);
    const session = TestBed.inject(WorkspaceSessionService);
    const tabState = TestBed.inject(TabStateRegistryService);

    const savedDiffState = {
      original: { viewState: { scrollTop: 120 } },
      modified: { viewState: { scrollTop: 240 } },
    };
    const origRestoreSpy = vi.fn();
    const modRestoreSpy = vi.fn();
    const makeFakeModel = (initial: string) => {
      let val = initial;
      return {
        getValue: () => val,
        setValue: (next: string) => {
          val = next;
        },
        onDidChangeContent: () => ({ dispose() {} }),
        dispose() {},
      };
    };
    const origEditor = {
      updateOptions: vi.fn(),
      saveViewState: vi.fn(() => savedDiffState.original),
      restoreViewState: origRestoreSpy,
    };
    const modEditor = {
      updateOptions: vi.fn(),
      saveViewState: vi.fn(() => savedDiffState.modified),
      restoreViewState: modRestoreSpy,
    };
    loadMonacoImpl = async () => ({
      Uri: { parse: (v: string) => v },
      editor: {
        createModel: (val: string) => makeFakeModel(val),
        createDiffEditor: () => ({
          getOriginalEditor: () => origEditor,
          getModifiedEditor: () => modEditor,
          setModel: vi.fn(),
          updateOptions: vi.fn(),
          layout: vi.fn(),
          getLineChanges: () => [],
          onDidUpdateDiff: () => ({ dispose() {} }),
          dispose: vi.fn(),
        }),
        setModelLanguage: vi.fn(),
        setTheme: vi.fn(),
        remeasureFonts: vi.fn(),
      },
    });

    registry.registerTool(diffStudio);
    session.selectTool('diff-studio');
    const tab1 = session.activeTabId()!;
    fixture = TestBed.createComponent(DiffStudioWorkspace);
    fixture.detectChanges();
    await fixture.whenStable();
    await Promise.resolve();

    session.selectTool('diff-studio', { originalText: 'tab2' }, { forceNew: true });
    const tab2 = session.activeTabId()!;
    fixture.detectChanges();
    await fixture.whenStable();
    await Promise.resolve();

    expect(tab2).not.toBe(tab1);
    expect(tabState.getTabState(tab1)?.diffEditorViewState).toEqual(savedDiffState);

    session.activateTab(tab1);
    fixture.detectChanges();
    await fixture.whenStable();
    await Promise.resolve();

    expect(origRestoreSpy).toHaveBeenCalledWith(savedDiffState.original);
    expect(modRestoreSpy).toHaveBeenCalledWith(savedDiffState.modified);
  });
});
