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

  it('should open settings modal when settings button clicked', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const settingsBtn = compiled.querySelector('.settings-btn') as HTMLButtonElement;
    expect(settingsBtn).toBeTruthy();

    settingsBtn.click();
    fixture.detectChanges();

    expect(component['isSettingsOpen']()).toBe(true);
  });
});
