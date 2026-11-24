import 'fake-indexeddb/auto';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { StorageService } from './storage.service';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  let service: ThemeService;
  let storage: StorageService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [StorageService, ThemeService],
    });
    storage = TestBed.inject(StorageService);
    service = TestBed.inject(ThemeService);
  });

  it('should initialize with default theme auto and reducedMotion false', () => {
    expect(service.theme()).toBe('auto');
    expect(service.reducedMotion()).toBe(false);
  });

  it('should set theme and update effectiveTheme signal', () => {
    service.setTheme('vs-dark');
    expect(service.theme()).toBe('vs-dark');
    expect(service.effectiveTheme()).toBe('vs-dark');

    service.setTheme('vs-light');
    expect(service.theme()).toBe('vs-light');
    expect(service.effectiveTheme()).toBe('vs-light');
  });

  it('should toggle and set reduced motion preference', () => {
    service.setReducedMotion(true);
    expect(service.reducedMotion()).toBe(true);
    service.setReducedMotion(false);
    expect(service.reducedMotion()).toBe(false);
  });

  it('should update UI and editor font configurations', () => {
    service.setUiFont({ family: 'Inter, sans-serif', size: 16, letterSpacing: 0.5 });
    expect(service.uiFont()).toEqual({
      family: 'Inter, sans-serif',
      size: 16,
      letterSpacing: 0.5,
    });

    service.setEditorFont({ family: 'JetBrains Mono, monospace', size: 15, letterSpacing: 0 });
    expect(service.editorFont()).toEqual({
      family: 'JetBrains Mono, monospace',
      size: 15,
      letterSpacing: 0,
    });
  });

  it('should apply --ide-font-* CSS custom properties to documentElement', () => {
    service.setUiFont({ family: 'Inter, sans-serif', size: 15, letterSpacing: 0.5 });
    service.setEditorFont({ family: 'Fira Code, monospace', size: 16, letterSpacing: 1 });
    TestBed.flushEffects();

    const style = document.documentElement.style;
    expect(style.getPropertyValue('--ide-font-ui')).toBe('Inter, sans-serif');
    expect(style.getPropertyValue('--ide-font-size-ui')).toBe('15px');
    expect(style.getPropertyValue('--ide-letter-spacing-ui')).toBe('0.5px');
    expect(style.getPropertyValue('--ide-font-editor')).toBe('Fira Code, monospace');
    expect(style.getPropertyValue('--ide-font-size-editor')).toBe('16px');
    expect(style.getPropertyValue('--ide-letter-spacing-editor')).toBe('1px');
  });
});
