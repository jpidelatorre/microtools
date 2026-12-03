import 'fake-indexeddb/auto';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  ActionCatalogService,
  CommandDefinition,
  HotkeyRegistryService,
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
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [ThemeService, StorageService, ActionCatalogService, HotkeyRegistryService],
    }).compileComponents();

    const catalog = TestBed.inject(ActionCatalogService);
    themeService = TestBed.inject(ThemeService);
    fixture = TestBed.createComponent(TestHostComponent);
    host = fixture.componentInstance;
    catalog.registerCommands(host.commands());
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

  it('should render UI and Editor letterSpacing controls (-1 to 3, step 0.5) and Live Font Preview Box synced to theme tokens', () => {
    host.view.set('settings');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const uiSpacingInput = compiled.querySelector(
      '[data-testid="ui-letter-spacing-input"]',
    ) as HTMLInputElement;
    const editorSpacingInput = compiled.querySelector(
      '[data-testid="editor-letter-spacing-input"]',
    ) as HTMLInputElement;
    expect(uiSpacingInput).toBeTruthy();
    expect(editorSpacingInput).toBeTruthy();
    expect(uiSpacingInput.min).toBe('-1');
    expect(uiSpacingInput.max).toBe('3');
    expect(uiSpacingInput.step).toBe('0.5');
    expect(editorSpacingInput.min).toBe('-1');
    expect(editorSpacingInput.max).toBe('3');
    expect(editorSpacingInput.step).toBe('0.5');

    uiSpacingInput.value = '1.5';
    uiSpacingInput.dispatchEvent(new Event('change'));
    editorSpacingInput.value = '0.5';
    editorSpacingInput.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(themeService.uiFont().letterSpacing).toBe(1.5);
    expect(themeService.editorFont().letterSpacing).toBe(0.5);

    const previewBox = compiled.querySelector('[data-testid="live-font-preview"]') as HTMLElement;
    expect(previewBox).toBeTruthy();
    const uiPreview = previewBox.querySelector('.preview-ui-sample') as HTMLElement;
    const editorPreview = previewBox.querySelector('.preview-editor-sample') as HTMLElement;
    expect(uiPreview).toBeTruthy();
    expect(editorPreview).toBeTruthy();
    expect(document.documentElement.style.getPropertyValue('--ide-letter-spacing-ui')).toBe(
      '1.5px',
    );
    expect(document.documentElement.style.getPropertyValue('--ide-letter-spacing-editor')).toBe(
      '0.5px',
    );
  });

  it('should describe redesigned studios accurately in Documentation view without CSV', () => {
    host.view.set('docs');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const cards = Array.from(compiled.querySelectorAll('.doc-card'));
    expect(cards.length).toBe(3);

    const dataCard = cards[0].textContent ?? '';
    expect(dataCard).toContain('JSON');
    expect(dataCard).toContain('YAML');
    expect(dataCard).toContain('TOML');
    expect(dataCard).toContain('XML');
    expect(dataCard).not.toContain('CSV');

    const transformerCard = cards[1].textContent ?? '';
    expect(transformerCard).toContain('Slugifier');
    expect(transformerCard).toContain('Base64URL');
    expect(transformerCard).toContain('Line Utilities');

    const diffCard = cards[2].textContent ?? '';
    expect(diffCard).toContain('.patch');
    expect(diffCard).toContain('Inline');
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

  it('should open rebind modal, detect conflict, and allow saving custom keybinding', () => {
    host.view.set('shortcuts');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const editBtn = compiled.querySelector('.edit-btn') as HTMLElement;
    expect(editBtn).toBeTruthy();

    // Click edit on the first command (Quick Open, default Mod+P)
    editBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    expect(compiled.querySelector('.rebind-dialog')).toBeTruthy();
    expect(compiled.textContent).toContain('Rebind: Quick Open Tools');

    // Simulate keydown with conflict (Mod+, which belongs to Open Settings)
    const recorder = compiled.querySelector('.rebind-recorder') as HTMLElement;
    recorder.dispatchEvent(
      new KeyboardEvent('keydown', { key: ',', ctrlKey: true, bubbles: true }),
    );
    fixture.detectChanges();

    // Should detect conflict
    expect(compiled.querySelector('.conflict-alert')).toBeTruthy();
    expect(compiled.textContent).toContain('Conflict Detected');
    expect(compiled.textContent).toContain('Open Settings');

    // Save replacement
    const saveBtn = compiled.querySelector('.save-btn') as HTMLElement;
    expect(saveBtn.textContent).toContain('Replace');
    saveBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    // Modal should close and row should show modified badge
    expect(compiled.querySelector('.rebind-dialog')).toBeFalsy();
    expect(compiled.textContent).toContain('Modified');
  });

  it('should reset single and all keybindings to defaults', () => {
    host.view.set('shortcuts');
    fixture.detectChanges();

    const hotkeyRegistry = TestBed.inject(HotkeyRegistryService);
    hotkeyRegistry.setCustomKeybinding('workbench.action.quickOpen', 'Mod+K');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Mod+K');
    expect(compiled.textContent).toContain('Modified');

    // Reset single command
    const resetBtn = compiled.querySelector('.reset-btn') as HTMLElement;
    resetBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    expect(compiled.textContent).not.toContain('Modified');
    expect(compiled.textContent).toContain('Mod+P');

    // Set custom again and reset all
    hotkeyRegistry.setCustomKeybinding('workbench.action.quickOpen', 'Mod+Shift+K');
    fixture.detectChanges();
    expect(compiled.textContent).toContain('Modified');

    const resetAllBtn = compiled.querySelector('.reset-all-btn') as HTMLElement;
    resetAllBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    expect(compiled.textContent).not.toContain('Modified');
    expect(compiled.textContent).toContain('Mod+P');
  });
});
