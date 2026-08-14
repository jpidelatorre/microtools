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

  it('should register both data format and text transformer studios', () => {
    expect(component).toBeTruthy();
    const tools = component['tools']();
    expect(tools.some((t) => t.id === 'text-data-studio')).toBe(true);
    expect(tools.some((t) => t.id === 'text-transformer-studio')).toBe(true);
  });

  it('should switch to Text Transformer Studio and transform case', () => {
    component.selectTool('text-transformer-studio');
    component['inputText'].set('microtools application');
    component['transformCategory'].set('case');
    component['caseType'].set('constant');
    fixture.detectChanges();

    expect(component['outputText']()).toBe('MICROTOOLS_APPLICATION');
  });

  it('should encode base64 in Text Transformer Studio', () => {
    component.selectTool('text-transformer-studio');
    component['inputText'].set('Hello World');
    component['transformCategory'].set('codec');
    component['codecType'].set('base64');
    component['codecDirection'].set('encode');
    fixture.detectChanges();

    expect(component['outputText']()).toBe('SGVsbG8gV29ybGQ=');
  });
});
