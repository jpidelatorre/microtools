import 'fake-indexeddb/auto';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  LayoutService,
  MicroUrlService,
  StorageService,
  ThemeService,
  ToolRegistryService,
} from '@microtools/core';
import { App } from './app';

describe('App Component', () => {
  let fixture: ComponentFixture<App>;
  let component: App;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [ToolRegistryService, LayoutService, StorageService, ThemeService, MicroUrlService],
    }).compileComponents();

    fixture = TestBed.createComponent(App);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the app and automatically select Data Format Studio by default', () => {
    expect(component).toBeTruthy();
    expect(component['activeTool']()?.id).toBe('text-data-studio');
  });

  it('should format JSON input and produce valid beautified output', () => {
    component['inputText'].set('{"app":"microtools","version":1}');
    component['sourceFormat'].set('json');
    component['operation'].set('format');
    fixture.detectChanges();

    expect(component['hasError']()).toBe(false);
    expect(component['outputText']()).toContain('  "app": "microtools"');
  });

  it('should convert JSON to YAML reactively', () => {
    component['inputText'].set('{"app":"microtools"}');
    component['sourceFormat'].set('json');
    component['targetFormat'].set('yaml');
    component['operation'].set('convert');
    fixture.detectChanges();

    expect(component['hasError']()).toBe(false);
    expect(component['outputText']()).toContain('app: microtools');
  });

  it('should display error banner on invalid input syntax', () => {
    component['inputText'].set('{not valid json}');
    component['sourceFormat'].set('json');
    component['operation'].set('format');
    fixture.detectChanges();

    expect(component['hasError']()).toBe(true);
    expect(component['errorMessage']()).toBeTruthy();
  });

  it('should render TreeView when operation is tree', () => {
    component['inputText'].set('{"app":"microtools"}');
    component['sourceFormat'].set('json');
    component['operation'].set('tree');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('microtools-tree-view')).toBeTruthy();
  });
});
