import 'fake-indexeddb/auto';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  ActionCatalogService,
  CommandPaletteService,
  PinnedToolsService,
  StorageService,
  ToolRegistryService,
  WorkspaceSessionService,
} from '@microtools/core';
import { CommandPalette } from './command-palette';

@Component({
  imports: [CommandPalette],
  template: `<microtools-command-palette />`,
})
class TestHostComponent {}

describe('CommandPalette Component', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let palette: CommandPaletteService;
  let toolRegistry: ToolRegistryService;
  let actionCatalog: ActionCatalogService;
  let pinnedTools: PinnedToolsService;
  let storage: StorageService;
  let session: WorkspaceSessionService;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents();

    toolRegistry = TestBed.inject(ToolRegistryService);
    actionCatalog = TestBed.inject(ActionCatalogService);
    pinnedTools = TestBed.inject(PinnedToolsService);
    storage = TestBed.inject(StorageService);
    session = TestBed.inject(WorkspaceSessionService);
    palette = TestBed.inject(CommandPaletteService);

    toolRegistry.registerTool({
      id: 'text-data-studio',
      name: 'Data Format Studio',
      description: 'Format converter',
      icon: '🔄',
      category: 'text',
      tags: ['json', 'xml', 'yaml'],
      inputs: [],
      outputs: [],
      execute: async () => ({ output: '', isValid: true }),
    });
    toolRegistry.registerTool({
      id: 'diff-studio',
      name: 'Diff Studio',
      description: 'Side by side diffing',
      icon: '📊',
      category: 'text',
      tags: ['diff', 'compare'],
      inputs: [],
      outputs: [],
      execute: async () => ({ output: '', isValid: true }),
    });

    actionCatalog.registerCommands([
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

    palette.open();
    fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();
  });

  it('should render modal dialog when CommandPaletteService is open', () => {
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
    const selectToolSpy = vi.spyOn(session, 'selectTool');
    const compiled = fixture.nativeElement as HTMLElement;
    const input = compiled.querySelector('.palette-input') as HTMLInputElement;

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    fixture.detectChanges();

    const items = compiled.querySelectorAll('.palette-item');
    expect(items[1].classList.contains('selected')).toBe(true);

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();

    expect(selectToolSpy).toHaveBeenCalledWith('diff-studio');
    expect(palette.isOpen()).toBe(false);
  });

  it('should close on Escape key or backdrop click', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const input = compiled.querySelector('.palette-input') as HTMLInputElement;

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(palette.isOpen()).toBe(false);

    palette.open();
    fixture.detectChanges();
    const backdrop = compiled.querySelector('.palette-backdrop') as HTMLElement;
    backdrop.dispatchEvent(new MouseEvent('click'));
    fixture.detectChanges();
    expect(palette.isOpen()).toBe(false);
  });

  it('should show grouped Pinned / Favorites, Recent History (top 5), and All Tools when query is empty, and flat fuzzy results with pin badges when typing', async () => {
    await storage.clearTabStates();
    pinnedTools.togglePin('diff-studio');
    for (let i = 0; i < 7; i++) {
      await storage.saveTabState({
        tabId: `tab-${i + 1}`,
        toolId: 'text-data-studio',
        title: 'Data Format Studio',
        values: { sourceText: `entry-${i + 1}` },
        inRecent: true,
      });
    }
    fixture.detectChanges();

    const openRecentSpy = vi.spyOn(session, 'openRecentEntry');
    const compiled = fixture.nativeElement as HTMLElement;
    const groupHeaders = Array.from(compiled.querySelectorAll('.palette-group-header')).map((el) =>
      el.textContent?.trim(),
    );
    expect(groupHeaders).toEqual(['Pinned / Favorites', 'Recent History', 'All Tools']);

    // 1 pinned + 5 recent history + 2 all tools = 8 items
    const items = compiled.querySelectorAll('.palette-item');
    expect(items.length).toBe(8);

    // Click a history item -> dispatches openRecentEntry
    (items[1] as HTMLElement).click();
    fixture.detectChanges();
    expect(openRecentSpy).toHaveBeenCalledTimes(1);
    expect(openRecentSpy.mock.calls[0][0].values['sourceText']).toMatch(/^entry-/);

    palette.open();
    fixture.detectChanges();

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
