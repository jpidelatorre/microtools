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

  it('should register all Phase 1 MVP studios in registry', () => {
    expect(component).toBeTruthy();
    const tools = component['tools']();
    expect(tools.some((t) => t.id === 'text-data-studio')).toBe(true);
    expect(tools.some((t) => t.id === 'text-transformer-studio')).toBe(true);
    expect(tools.some((t) => t.id === 'diff-studio')).toBe(true);
  });

  it('should switch to Diff Studio and compute difference stats', () => {
    component.selectTool('diff-studio');
    component['inputText'].set('const x = 1;');
    component['modifiedText'].set('const x = 2;');
    fixture.detectChanges();

    const diff = component['diffData']();
    expect(diff).toBeDefined();
    expect(diff.stats.added).toBe(1);
    expect(diff.stats.removed).toBe(1);

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('microtools-monaco-diff')).toBeTruthy();
  });

  it('should apply preprocessing filters in Diff Studio', () => {
    component.selectTool('diff-studio');
    component['inputText'].set('  const x = 1;  ');
    component['modifiedText'].set('const x = 1;');
    component['trimLines'].set(true);
    fixture.detectChanges();

    const diff = component['diffData']();
    expect(diff.stats.similarity).toBe(100);
  });
});
