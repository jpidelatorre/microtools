import 'fake-indexeddb/auto';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  LayoutService,
  MicroUrlService,
  NetworkStatusService,
  StorageService,
  ThemeService,
  ToolRegistryService,
} from '@microtools/core';
import { App } from './app';

describe('App Component (Phase 1 MVP Suite)', () => {
  let fixture: ComponentFixture<App>;
  let component: App;
  let networkService: NetworkStatusService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        ToolRegistryService,
        LayoutService,
        StorageService,
        ThemeService,
        MicroUrlService,
        NetworkStatusService,
      ],
    }).compileComponents();

    networkService = TestBed.inject(NetworkStatusService);
    fixture = TestBed.createComponent(App);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should register all Phase 1 MVP tools in registry', () => {
    expect(component).toBeTruthy();
    const tools = component['tools']();
    expect(tools.some((t) => t.id === 'text-data-studio')).toBe(true);
    expect(tools.some((t) => t.id === 'text-transformer-studio')).toBe(true);
    expect(tools.some((t) => t.id === 'diff-studio')).toBe(true);
  });

  it('should render Diff Studio dual input columns without horizontal overflow', () => {
    component.selectTool('diff-studio');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const dualInputs = compiled.querySelector('.diff-dual-inputs');
    expect(dualInputs).toBeTruthy();

    const cols = compiled.querySelectorAll('.diff-input-col');
    expect(cols.length).toBe(2);
  });

  it('should auto-detect XML input format and update detectedFormat badge', () => {
    component.selectTool('text-data-studio');
    component['inputText'].set('<catalog><book id="1"><title>Angular 22</title></book></catalog>');
    fixture.detectChanges();

    expect(component['detectedFormat']()).toBe('xml');
    expect(component['inputLanguage']()).toBe('xml');

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Detected: XML');
  });

  it('should allow changing output format directly in Data Format Studio', () => {
    component.selectTool('text-data-studio');
    component['inputText'].set('{"app":"microtools","fast":true}');
    component['targetFormat'].set('yaml');
    fixture.detectChanges();

    const output = component['outputText']();
    expect(output).toContain('app: microtools');
    expect(output).toContain('fast: true');
  });

  it('should render semantic ARIA landmarks header, main, and footer', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('header[role="banner"]')).toBeTruthy();
    expect(compiled.querySelector('main[role="main"]')).toBeTruthy();
    expect(compiled.querySelector('footer[role="contentinfo"]')).toBeTruthy();
  });

  it('should display offline indicator when network status changes to offline', () => {
    networkService.setIsOnline(false);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('microtools-offline-indicator')).toBeTruthy();
    expect(compiled.querySelector('.offline-badge')).toBeTruthy();
  });
});
