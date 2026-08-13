import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { ToolRegistryService } from '@microtools/core';
import { App } from './app';

describe('App', () => {
  let registry: ToolRegistryService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [ToolRegistryService],
    }).compileComponents();

    registry = TestBed.inject(ToolRegistryService);
  });

  it('should create the app and register default tracer tool', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
    expect(registry.getTool('tracer-text-tool')).toBeDefined();
  });

  it('should render the brand title', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.brand-title')?.textContent).toContain('Microtools');
  });

  it('should render the tracer tool card in the tools directory', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const toolCard = compiled.querySelector('[data-testid="tool-tracer-text-tool"]');
    expect(toolCard).toBeTruthy();
    expect(toolCard?.querySelector('.tool-name')?.textContent).toContain('Tracer Text Tool');
    expect(toolCard?.querySelector('.tool-description')?.textContent).toContain('A tracer tool');
  });
});
