import 'fake-indexeddb/auto';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LayoutService, ThemeService, StorageService } from '@microtools/core';
import { MonacoDiff, DiffMetrics } from './monaco-diff';
import { MonacoLoaderService } from './monaco-loader';

describe('MonacoDiff', () => {
  describe('Native Fallback Mode', () => {
    let fixture: ComponentFixture<MonacoDiff>;
    let component: MonacoDiff;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [MonacoDiff],
        providers: [
          LayoutService,
          ThemeService,
          StorageService,
          {
            provide: MonacoLoaderService,
            useValue: { loadMonaco: vi.fn(() => new Promise(() => {})) },
          },
        ],
      }).compileComponents();

      fixture = TestBed.createComponent(MonacoDiff);
      component = fixture.componentInstance;
    });

    it('should create and render native side-by-side diff in fallback mode', () => {
      component.useNativeFallback.set(true);
      fixture.componentRef.setInput('original', 'line 1');
      fixture.componentRef.setInput('modified', 'line 1 modified');
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const textareas = compiled.querySelectorAll('textarea');
      expect(textareas.length).toBe(2);
      expect(textareas[0].value).toBe('line 1');
      expect(textareas[1].value).toBe('line 1 modified');
    });

    it('should update original and modified signals when user types in textareas', () => {
      component.useNativeFallback.set(true);
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const textareas = compiled.querySelectorAll('textarea');

      textareas[0].value = 'new original text';
      textareas[0].dispatchEvent(new Event('input'));
      expect(component.original()).toBe('new original text');

      textareas[1].value = 'new modified text';
      textareas[1].dispatchEvent(new Event('input'));
      expect(component.modified()).toBe('new modified text');
    });

    it('should respect readOnly input in fallback textareas', () => {
      component.useNativeFallback.set(true);
      fixture.componentRef.setInput('readOnly', true);
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const textareas = compiled.querySelectorAll('textarea');
      expect(textareas[0].readOnly).toBe(true);
      expect(textareas[1].readOnly).toBe(true);
    });

    it('should apply distinct per-pane ariaLabel inputs to fallback textareas and diff container', () => {
      fixture.componentRef.setInput('ariaLabel', 'Custom Diff Region');
      fixture.componentRef.setInput('originalAriaLabel', 'Left source pane');
      fixture.componentRef.setInput('modifiedAriaLabel', 'Right target pane');
      component.useNativeFallback.set(true);
      fixture.detectChanges();

      const textareas = fixture.nativeElement.querySelectorAll('textarea');
      expect(textareas[0].getAttribute('aria-label')).toBe('Left source pane');
      expect(textareas[1].getAttribute('aria-label')).toBe('Right target pane');

      component.useNativeFallback.set(false);
      fixture.detectChanges();

      const container = fixture.nativeElement.querySelector(
        '.monaco-diff-container',
      ) as HTMLElement;
      expect(container.getAttribute('aria-label')).toBe('Custom Diff Region');
    });

    it('should toggle fallback mode via useNativeFallback model and toggleFallback()', () => {
      component.useNativeFallback.set(true);
      fixture.detectChanges();
      expect(component.useNativeFallback()).toBe(true);
      expect(fixture.nativeElement.querySelectorAll('textarea').length).toBe(2);

      component.toggleFallback();
      fixture.detectChanges();
      expect(component.useNativeFallback()).toBe(false);
      expect(fixture.nativeElement.querySelector('.monaco-diff-container')).toBeTruthy();

      component.toggleFallback();
      expect(component.useNativeFallback()).toBe(true);
    });

    it('should swap original and modified contents via swap()', () => {
      component.original.set('Alpha');
      component.modified.set('Beta');

      component.swap();

      expect(component.original()).toBe('Beta');
      expect(component.modified()).toBe('Alpha');
    });

    it('should focus the first fallback textarea when focus() is called in fallback mode', () => {
      component.useNativeFallback.set(true);
      fixture.detectChanges();

      const textareas = fixture.nativeElement.querySelectorAll('textarea');
      const focusSpy = vi.spyOn(textareas[0], 'focus');

      component.focus();
      expect(focusSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('Monaco Editor Integration & Bidirectional Reactivity', () => {
    let fixture: ComponentFixture<MonacoDiff>;
    let component: MonacoDiff;
    let mockDiffEditor: any;
    let mockOriginalEditor: any;
    let mockModifiedEditor: any;
    let mockOriginalModel: any;
    let mockModifiedModel: any;
    let mockMonacoApi: any;
    let mockLoader: { loadMonaco: ReturnType<typeof vi.fn> };
    let origContentListener: (() => void) | null = null;
    let modContentListener: (() => void) | null = null;
    let diffUpdateListener: (() => void) | null = null;
    let modelCount = 0;

    beforeEach(async () => {
      origContentListener = null;
      modContentListener = null;
      diffUpdateListener = null;
      modelCount = 0;

      mockOriginalModel = {
        _value: 'initial original',
        getValue: vi.fn(function () {
          return mockOriginalModel._value;
        }),
        setValue: vi.fn(function (v: string) {
          mockOriginalModel._value = v;
        }),
        onDidChangeContent: vi.fn((cb: () => void) => {
          origContentListener = cb;
          return { dispose: vi.fn() };
        }),
        dispose: vi.fn(),
      };

      mockModifiedModel = {
        _value: 'initial modified',
        getValue: vi.fn(function () {
          return mockModifiedModel._value;
        }),
        setValue: vi.fn(function (v: string) {
          mockModifiedModel._value = v;
        }),
        onDidChangeContent: vi.fn((cb: () => void) => {
          modContentListener = cb;
          return { dispose: vi.fn() };
        }),
        dispose: vi.fn(),
      };

      mockOriginalEditor = {
        saveViewState: vi.fn(() => ({ pane: 'orig' })),
        restoreViewState: vi.fn(),
        updateOptions: vi.fn(),
      };

      mockModifiedEditor = {
        saveViewState: vi.fn(() => ({ pane: 'mod' })),
        restoreViewState: vi.fn(),
        updateOptions: vi.fn(),
      };

      mockDiffEditor = {
        setModel: vi.fn(),
        updateOptions: vi.fn(),
        layout: vi.fn(),
        dispose: vi.fn(),
        goToDiff: vi.fn(),
        getOriginalEditor: vi.fn(() => mockOriginalEditor),
        getModifiedEditor: vi.fn(() => mockModifiedEditor),
        onDidUpdateDiff: vi.fn((cb: () => void) => {
          diffUpdateListener = cb;
          return { dispose: vi.fn() };
        }),
        getLineChanges: vi.fn(() => [
          {
            originalStartLineNumber: 1,
            originalEndLineNumber: 2,
            modifiedStartLineNumber: 1,
            modifiedEndLineNumber: 3,
          },
        ]),
      };

      mockMonacoApi = {
        editor: {
          createDiffEditor: vi.fn(() => mockDiffEditor),
          createModel: vi.fn((content: string) => {
            modelCount++;
            if (modelCount % 2 === 1) {
              mockOriginalModel._value = content;
              return mockOriginalModel;
            } else {
              mockModifiedModel._value = content;
              return mockModifiedModel;
            }
          }),
          setModelLanguage: vi.fn(),
          setTheme: vi.fn(),
          remeasureFonts: vi.fn(),
        },
      };

      mockLoader = {
        loadMonaco: vi.fn(() => Promise.resolve(mockMonacoApi)),
      };

      await TestBed.configureTestingModule({
        imports: [MonacoDiff],
        providers: [
          LayoutService,
          ThemeService,
          StorageService,
          { provide: MonacoLoaderService, useValue: mockLoader },
        ],
      }).compileComponents();

      fixture = TestBed.createComponent(MonacoDiff);
      component = fixture.componentInstance;
    });

    it('should initialize Monaco Diff Editor successfully', async () => {
      component.useNativeFallback.set(false);
      fixture.componentRef.setInput('original', 'original');
      fixture.componentRef.setInput('modified', 'modified');
      fixture.componentRef.setInput('language', 'typescript');
      fixture.componentRef.setInput('renderSideBySide', true);
      fixture.componentRef.setInput('ignoreTrimWhitespace', true);
      fixture.detectChanges();

      await component.initDiffMonaco();

      expect(mockLoader.loadMonaco).toHaveBeenCalled();
      expect(mockMonacoApi.editor.createDiffEditor).toHaveBeenCalled();
      expect(mockDiffEditor.setModel).toHaveBeenCalledWith({
        original: mockOriginalModel,
        modified: mockModifiedModel,
      });
      expect(component.getDiffEditor()).toBe(mockDiffEditor);
    });

    it('should update component signals when Monaco models trigger onDidChangeContent', async () => {
      component.useNativeFallback.set(false);
      fixture.detectChanges();
      await component.initDiffMonaco();

      expect(origContentListener).toBeTruthy();
      expect(modContentListener).toBeTruthy();

      mockOriginalModel._value = 'original changed in editor';
      origContentListener!();
      expect(component.original()).toBe('original changed in editor');

      mockModifiedModel._value = 'modified changed in editor';
      modContentListener!();
      expect(component.modified()).toBe('modified changed in editor');
    });

    it('should update Monaco models when input signals change externally', async () => {
      component.useNativeFallback.set(false);
      fixture.detectChanges();
      await component.initDiffMonaco();

      component.original.set('external original update');
      component.modified.set('external modified update');
      fixture.detectChanges();

      expect(mockOriginalModel.setValue).toHaveBeenCalledWith('external original update');
      expect(mockModifiedModel.setValue).toHaveBeenCalledWith('external modified update');
    });

    it('should react to options, language, and theme changes', async () => {
      const themeService = TestBed.inject(ThemeService);
      component.useNativeFallback.set(false);
      fixture.detectChanges();
      await component.initDiffMonaco();

      fixture.componentRef.setInput('language', 'json');
      fixture.componentRef.setInput('renderSideBySide', false);
      fixture.componentRef.setInput('ignoreTrimWhitespace', false);
      fixture.componentRef.setInput('readOnly', true);
      themeService.setTheme('vs-light');
      fixture.detectChanges();

      expect(mockMonacoApi.editor.setModelLanguage).toHaveBeenCalledWith(mockOriginalModel, 'json');
      expect(mockMonacoApi.editor.setModelLanguage).toHaveBeenCalledWith(mockModifiedModel, 'json');
      expect(mockMonacoApi.editor.setTheme).toHaveBeenCalledWith('vs');
      expect(mockDiffEditor.updateOptions).toHaveBeenCalledWith(
        expect.objectContaining({
          renderSideBySide: false,
          ignoreTrimWhitespace: false,
          readOnly: true,
          originalEditable: false,
        }),
      );
    });

    it('should sync ThemeService.editorFont() and call remeasureFonts() on fontFamily or letterSpacing changes', async () => {
      const themeService = TestBed.inject(ThemeService);
      component.useNativeFallback.set(false);
      fixture.detectChanges();
      await component.initDiffMonaco();

      mockDiffEditor.updateOptions.mockClear();
      mockMonacoApi.editor.remeasureFonts.mockClear();

      const current = themeService.editorFont();
      themeService.setEditorFont({ ...current, size: 17 });
      fixture.detectChanges();

      expect(mockDiffEditor.updateOptions).toHaveBeenCalledWith(
        expect.objectContaining({
          fontFamily: current.family,
          fontSize: 17,
          letterSpacing: current.letterSpacing,
        }),
      );
      expect(mockMonacoApi.editor.remeasureFonts).not.toHaveBeenCalled();

      themeService.setEditorFont({
        family: 'JetBrains Mono, monospace',
        size: 17,
        letterSpacing: current.letterSpacing,
      });
      fixture.detectChanges();
      expect(mockMonacoApi.editor.remeasureFonts).toHaveBeenCalledTimes(1);

      themeService.setEditorFont({
        family: 'JetBrains Mono, monospace',
        size: 17,
        letterSpacing: 1,
      });
      fixture.detectChanges();
      expect(mockMonacoApi.editor.remeasureFonts).toHaveBeenCalledTimes(2);
    });

    it('should expose saveViewState() and restoreViewState() for both diff panes', async () => {
      component.useNativeFallback.set(false);
      fixture.detectChanges();
      await component.initDiffMonaco();

      const state = component.saveViewState();
      expect(state).toEqual({
        original: { pane: 'orig' },
        modified: { pane: 'mod' },
      });

      component.restoreViewState(state);
      expect(mockOriginalEditor.restoreViewState).toHaveBeenCalledWith({ pane: 'orig' });
      expect(mockModifiedEditor.restoreViewState).toHaveBeenCalledWith({ pane: 'mod' });
    });

    it('should compute diff metrics and line changes on onDidUpdateDiff event', async () => {
      component.useNativeFallback.set(false);
      let emittedMetrics: DiffMetrics | null = null;
      component.diffMetricsChange.subscribe((m) => {
        emittedMetrics = m;
      });

      fixture.detectChanges();
      await component.initDiffMonaco();

      expect(component.lineChanges().length).toBe(1);
      expect(component.diffMetrics()).toEqual({
        added: 3,
        removed: 2,
        changesCount: 1,
      });
      expect(emittedMetrics).toEqual({
        added: 3,
        removed: 2,
        changesCount: 1,
      });

      mockDiffEditor.getLineChanges.mockReturnValue([
        {
          originalStartLineNumber: 0,
          originalEndLineNumber: 0,
          modifiedStartLineNumber: 5,
          modifiedEndLineNumber: 8,
        },
      ]);
      diffUpdateListener!();

      expect(component.diffMetrics()).toEqual({
        added: 4,
        removed: 0,
        changesCount: 1,
      });
    });

    it('should navigate diff changes via diffEditor.goToDiff', async () => {
      component.useNativeFallback.set(false);
      fixture.detectChanges();
      await component.initDiffMonaco();

      component.nextChange();
      expect(mockDiffEditor.goToDiff).toHaveBeenCalledWith('next');

      component.prevChange();
      expect(mockDiffEditor.goToDiff).toHaveBeenCalledWith('previous');
    });

    it('should fallback to native view when Monaco loading throws error', async () => {
      mockLoader.loadMonaco.mockRejectedValueOnce(new Error('Monaco load failed'));
      await TestBed.resetTestingModule();
      await TestBed.configureTestingModule({
        imports: [MonacoDiff],
        providers: [
          LayoutService,
          ThemeService,
          StorageService,
          { provide: MonacoLoaderService, useValue: mockLoader },
        ],
      }).compileComponents();

      const freshFixture = TestBed.createComponent(MonacoDiff);
      const freshComponent = freshFixture.componentInstance;
      freshComponent.useNativeFallback.set(false);
      freshFixture.detectChanges();

      await freshComponent.initDiffMonaco();
      expect(freshComponent.useNativeFallback()).toBe(true);
    });

    it('should cleanup Monaco resources and disposables on destroy', async () => {
      component.useNativeFallback.set(false);
      fixture.detectChanges();
      await component.initDiffMonaco();

      fixture.destroy();

      expect(mockDiffEditor.dispose).toHaveBeenCalled();
      expect(mockOriginalModel.dispose).toHaveBeenCalled();
      expect(mockModifiedModel.dispose).toHaveBeenCalled();
      expect(component.getDiffEditor()).toBeNull();
    });
  });
});
