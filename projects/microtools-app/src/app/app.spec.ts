import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { LayoutService, ToolRegistryService } from '@microtools/core';
import { App } from './app';

describe('App Component', () => {
  let fixture: ComponentFixture<App>;
  let component: App;
  let registry: ToolRegistryService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [ToolRegistryService, LayoutService],
    }).compileComponents();

    registry = TestBed.inject(ToolRegistryService);
    fixture = TestBed.createComponent(App);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the app and automatically select default tracer tool', () => {
    expect(component).toBeTruthy();
    expect(component['activeTool']()?.id).toBe('tracer-text-tool');
  });

  it('should calculate transformed output reactively', () => {
    component['inputText'].set('testing input');
    fixture.detectChanges();

    const output = JSON.parse(component['outputText']());
    expect(output).toEqual({
      uppercase: 'TESTING INPUT',
      length: 13,
    });
  });

  it('should render Shell with input and output editor regions', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('microtools-shell')).toBeTruthy();
    expect(compiled.querySelectorAll('microtools-monaco-editor').length).toBe(2);
  });
});
