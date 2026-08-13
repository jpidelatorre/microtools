import 'fake-indexeddb/auto';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { StorageService, ThemeService } from '@microtools/core';
import { Settings } from './settings';

describe('Settings Component', () => {
  let fixture: ComponentFixture<Settings>;
  let component: Settings;
  let themeService: ThemeService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Settings],
      providers: [StorageService, ThemeService],
    }).compileComponents();

    themeService = TestBed.inject(ThemeService);
    fixture = TestBed.createComponent(Settings);
    component = fixture.componentInstance;
    component.isOpen.set(true);
    fixture.detectChanges();
  });

  it('should render theme choices and switch theme', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const darkBtn = compiled.querySelector('[data-theme-btn="vs-dark"]') as HTMLButtonElement;
    expect(darkBtn).toBeTruthy();

    darkBtn.click();
    fixture.detectChanges();

    expect(themeService.theme()).toBe('vs-dark');
  });

  it('should toggle reduced motion preference', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const motionCheckbox = compiled.querySelector(
      'input[type="checkbox"]'
    ) as HTMLInputElement;
    expect(motionCheckbox).toBeTruthy();

    motionCheckbox.click();
    fixture.detectChanges();

    expect(themeService.reducedMotion()).toBe(true);
  });

  it('should update font size and show live preview', () => {
    component.onFontSizeChange('ui', 18);
    fixture.detectChanges();

    expect(themeService.uiFont().size).toBe(18);

    const compiled = fixture.nativeElement as HTMLElement;
    const preview = compiled.querySelector('.font-preview-box');
    expect(preview).toBeTruthy();
  });

  it('should emit or close when close button clicked', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const closeBtn = compiled.querySelector('.close-btn') as HTMLButtonElement;
    expect(closeBtn).toBeTruthy();

    closeBtn.click();
    fixture.detectChanges();

    expect(component.isOpen()).toBe(false);
  });
});
