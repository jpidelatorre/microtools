import 'fake-indexeddb/auto';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { LayoutService, ThemeService, StorageService } from '@microtools/core';
import { MonacoDiffComponent, DiffMetrics } from './monaco-diff.component';
import * as monacoLoader from './monaco-loader';

describe('MonacoDiffComponent', () => {
  afterEach(() => {
    monacoLoader.setMonacoLoaderPromise(null);
  });

  describe('Native Fallback Mode', () => {
    let fixture: ComponentFixture<MonacoDiffComponent>;
    let component: MonacoDiffComponent;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [MonacoDiffComponent],
        providers: [LayoutService, ThemeService, StorageService],
      }).compileComponents();

      fixture = TestBed.createComponent(MonacoDiffComponent);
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

    it('should toggle fallback mode and cleanup properly', () => {
      component.useNativeFallback.set(true);
      expect(component.useNativeFallback()).toBe(true);

      component.toggleFallback();
      expect(component.useNativeFallback()).toBe(false);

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
  });

  describe('Monaco Editor Integration & Bidirectional Reactivity', () => {
    let fixture: ComponentFixture<MonacoDiffComponent>;
    let component: MonacoDiffComponent;
    let mockDiffEditor: any;
    let mockOriginalModel: any;
    let mockModifiedModel: any;
    let mockNavigator: any;
    let mockMonacoApi: any;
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

      mockNavigator = {
        next: vi.fn(),
        previous: vi.fn(),
        dispose: vi.fn(),
      };

      mockDiffEditor = {
        setModel: vi.fn(),
        updateOptions: vi.fn(),
        layout: vi.fn(),
        dispose: vi.fn(),
        goToDiff: vi.fn(),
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
          createDiffNavigator: vi.fn(() => mockNavigator),
          setModelLanguage: vi.fn(),
          setTheme: vi.fn(),
        },
      };

      monacoLoader.setMonacoLoaderPromise(Promise.resolve(mockMonacoApi as any));

      await TestBed.configureTestingModule({
        imports: [MonacoDiffComponent],
        providers: [LayoutService, ThemeService, StorageService],
      }).compileComponents();

      fixture = TestBed.createComponent(MonacoDiffComponent);
      component = fixture.componentInstance;
    });

    it('should initialize Monaco Diff Editor and DiffNavigator successfully', async () => {
      component.useNativeFallback.set(false);
      fixture.componentRef.setInput('original', 'original');
      fixture.componentRef.setInput('modified', 'modified');
      fixture.componentRef.setInput('language', 'typescript');
      fixture.componentRef.setInput('renderSideBySide', true);
      fixture.componentRef.setInput('ignoreTrimWhitespace', true);
      fixture.detectChanges();

      await component.initDiffMonaco();

      expect(mockMonacoApi.editor.createDiffEditor).toHaveBeenCalled();
      expect(mockDiffEditor.setModel).toHaveBeenCalledWith({
        original: mockOriginalModel,
        modified: mockModifiedModel,
      });
      expect(mockMonacoApi.editor.createDiffNavigator).toHaveBeenCalledWith(mockDiffEditor, {
        followsCaret: true,
        ignoreCharChanges: false,
      });
      expect(component.getDiffEditor()).toBe(mockDiffEditor);
      expect(component.getDiffNavigator()).toBe(mockNavigator);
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

    it('should react to options and language changes', async () => {
      component.useNativeFallback.set(false);
      fixture.detectChanges();
      await component.initDiffMonaco();

      fixture.componentRef.setInput('language', 'json');
      fixture.componentRef.setInput('renderSideBySide', false);
      fixture.componentRef.setInput('ignoreTrimWhitespace', false);
      fixture.componentRef.setInput('readOnly', true);
      fixture.detectChanges();

      expect(mockMonacoApi.editor.setModelLanguage).toHaveBeenCalledWith(mockOriginalModel, 'json');
      expect(mockMonacoApi.editor.setModelLanguage).toHaveBeenCalledWith(mockModifiedModel, 'json');
      expect(mockDiffEditor.updateOptions).toHaveBeenCalledWith(
        expect.objectContaining({
          renderSideBySide: false,
          ignoreTrimWhitespace: false,
          readOnly: true,
          originalEditable: false,
        })
      );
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
        currentIndex: 0,
      });
      expect(emittedMetrics).toEqual({
        added: 3,
        removed: 2,
        changesCount: 1,
        currentIndex: 0,
      });

      // Simulate subsequent diff update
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
        currentIndex: 0,
      });
    });

    it('should navigate diff changes via nextChange() and prevChange()', async () => {
      component.useNativeFallback.set(false);
      fixture.detectChanges();
      await component.initDiffMonaco();

      component.nextChange();
      expect(mockNavigator.next).toHaveBeenCalled();

      component.prevChange();
      expect(mockNavigator.previous).toHaveBeenCalled();
    });

    it('should fallback to diffEditor.goToDiff when navigator is absent', async () => {
      delete (mockMonacoApi.editor as any).createDiffNavigator;
      component.useNativeFallback.set(false);
      fixture.detectChanges();
      await component.initDiffMonaco();

      component.nextChange();
      expect(mockDiffEditor.goToDiff).toHaveBeenCalledWith('next');

      component.prevChange();
      expect(mockDiffEditor.goToDiff).toHaveBeenCalledWith('previous');
    });

    it('should fallback to native view when Monaco loading throws error', async () => {
      monacoLoader.setMonacoLoaderPromise(Promise.reject(new Error('Monaco load failed')));
      await TestBed.resetTestingModule();
      await TestBed.configureTestingModule({
        imports: [MonacoDiffComponent],
        providers: [LayoutService, ThemeService, StorageService],
      }).compileComponents();

      const freshFixture = TestBed.createComponent(MonacoDiffComponent);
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

      component.ngOnDestroy();

      expect(mockDiffEditor.dispose).toHaveBeenCalled();
      expect(mockOriginalModel.dispose).toHaveBeenCalled();
      expect(mockModifiedModel.dispose).toHaveBeenCalled();
      expect(mockNavigator.dispose).toHaveBeenCalled();
      expect(component.getDiffEditor()).toBeNull();
      expect(component.getDiffNavigator()).toBeNull();
    });
  });
});
