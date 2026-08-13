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
});
