import 'fake-indexeddb/auto';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  LayoutService,
  StorageService,
  TabStateRegistryService,
  ThemeService,
} from '@microtools/core';
import { MonacoEditor } from './monaco-editor';
import { MonacoLoaderService } from './monaco-loader';

describe('MonacoEditor', () => {
  describe('Native Fallback Mode', () => {
    let fixture: ComponentFixture<MonacoEditor>;
    let component: MonacoEditor;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [MonacoEditor],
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

      fixture = TestBed.createComponent(MonacoEditor);
      component = fixture.componentInstance;
    });

    it('should create and render native textarea in fallback mode', () => {
      component.useNativeFallback.set(true);
      fixture.detectChanges();

      expect(component).toBeTruthy();
      const compiled = fixture.nativeElement as HTMLElement;
      const textarea = compiled.querySelector('textarea');
      expect(textarea).toBeTruthy();
    });

    it('should bind value to textarea and propagate changes', () => {
      component.useNativeFallback.set(true);
      fixture.componentRef.setInput('value', 'initial text');
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const textarea = compiled.querySelector('textarea') as HTMLTextAreaElement;
      expect(textarea.value).toBe('initial text');

      textarea.value = 'modified text';
      textarea.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      expect(component.value()).toBe('modified text');
    });

    it('should apply custom ariaLabel to both native textarea and monaco container', () => {
      fixture.componentRef.setInput('ariaLabel', 'Input editor');
      component.useNativeFallback.set(true);
      fixture.detectChanges();

      const textarea = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
      expect(textarea.getAttribute('aria-label')).toBe('Input editor');

      component.useNativeFallback.set(false);
      fixture.detectChanges();

      const container = fixture.nativeElement.querySelector('.monaco-container') as HTMLElement;
      expect(container.getAttribute('aria-label')).toBe('Input editor');
    });

    it('should toggle between Monaco and native fallback mode', () => {
      component.useNativeFallback.set(true);
      expect(component.useNativeFallback()).toBe(true);
      component.toggleFallback();
      expect(component.useNativeFallback()).toBe(false);
    });

    it('should render monaco-container when useNativeFallback is false', () => {
      component.useNativeFallback.set(false);
      fixture.detectChanges();

      expect(component.useNativeFallback()).toBe(false);
      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('.monaco-container')).toBeTruthy();
    });
  });

  describe('Monaco Editor Integration', () => {
    let fixture: ComponentFixture<MonacoEditor>;
    let component: MonacoEditor;
    let mockEditor: any;
    let mockModel: any;
    let mockMonacoApi: any;
    let mockLoader: { loadMonaco: ReturnType<typeof vi.fn> };
    let contentListener: (() => void) | null = null;
    let contentDisposable: { dispose: ReturnType<typeof vi.fn> };

    beforeEach(async () => {
      contentListener = null;
      contentDisposable = { dispose: vi.fn() };
      mockModel = { uri: 'inmemory://model/1' };

      const savedState = { cursorState: [{ position: { lineNumber: 2, column: 4 } }] };
      mockEditor = {
        _value: 'initial monaco value',
        getValue: vi.fn(() => mockEditor._value),
        setValue: vi.fn((val: string) => {
          mockEditor._value = val;
        }),
        getModel: vi.fn(() => mockModel),
        updateOptions: vi.fn(),
        layout: vi.fn(),
        dispose: vi.fn(),
        saveViewState: vi.fn(() => savedState),
        restoreViewState: vi.fn(),
        onDidChangeModelContent: vi.fn((cb: () => void) => {
          contentListener = cb;
          return contentDisposable;
        }),
      };

      mockMonacoApi = {
        editor: {
          create: vi.fn(() => mockEditor),
          setModelLanguage: vi.fn(),
          remeasureFonts: vi.fn(),
        },
      };

      mockLoader = {
        loadMonaco: vi.fn(() => Promise.resolve(mockMonacoApi)),
      };

      await TestBed.configureTestingModule({
        imports: [MonacoEditor],
        providers: [
          LayoutService,
          ThemeService,
          StorageService,
          { provide: MonacoLoaderService, useValue: mockLoader },
        ],
      }).compileComponents();

      fixture = TestBed.createComponent(MonacoEditor);
      component = fixture.componentInstance;
    });

    it('should initialize Monaco editor and sync values bidirectionally', async () => {
      component.useNativeFallback.set(false);
      fixture.componentRef.setInput('value', 'initial monaco value');
      fixture.detectChanges();

      await component.initMonaco();
      expect(mockLoader.loadMonaco).toHaveBeenCalled();
      expect(mockMonacoApi.editor.create).toHaveBeenCalled();

      mockEditor._value = 'edited inside monaco';
      contentListener!();
      expect(component.value()).toBe('edited inside monaco');

      component.value.set('updated from signal');
      fixture.detectChanges();
      expect(mockEditor.setValue).toHaveBeenCalledWith('updated from signal');
    });

    it('should sync ThemeService.editorFont() and call remeasureFonts() on fontFamily or letterSpacing changes', async () => {
      const themeService = TestBed.inject(ThemeService);
      component.useNativeFallback.set(false);
      fixture.detectChanges();
      await component.initMonaco();

      mockEditor.updateOptions.mockClear();
      mockMonacoApi.editor.remeasureFonts.mockClear();

      // Changing only size should updateOptions without remeasuring fonts
      const current = themeService.editorFont();
      themeService.setEditorFont({ ...current, size: 18 });
      fixture.detectChanges();

      expect(mockEditor.updateOptions).toHaveBeenCalledWith(
        expect.objectContaining({
          fontFamily: current.family,
          fontSize: 18,
          letterSpacing: current.letterSpacing,
        }),
      );
      expect(mockMonacoApi.editor.remeasureFonts).not.toHaveBeenCalled();

      // Changing fontFamily should call remeasureFonts()
      themeService.setEditorFont({
        family: 'Fira Code, monospace',
        size: 18,
        letterSpacing: current.letterSpacing,
      });
      fixture.detectChanges();
      expect(mockMonacoApi.editor.remeasureFonts).toHaveBeenCalledTimes(1);

      // Changing letterSpacing should call remeasureFonts()
      themeService.setEditorFont({ family: 'Fira Code, monospace', size: 18, letterSpacing: 1.5 });
      fixture.detectChanges();
      expect(mockMonacoApi.editor.remeasureFonts).toHaveBeenCalledTimes(2);
    });

    it('should expose saveViewState() and restoreViewState() delegating to Monaco editor', async () => {
      component.useNativeFallback.set(false);
      fixture.detectChanges();
      await component.initMonaco();

      const state = component.saveViewState();
      expect(mockEditor.saveViewState).toHaveBeenCalled();
      expect(state).toEqual({ cursorState: [{ position: { lineNumber: 2, column: 4 } }] });

      component.restoreViewState(state);
      expect(mockEditor.restoreViewState).toHaveBeenCalledWith(state);
    });

    it('should dispose editor and content subscription on destroy', async () => {
      component.useNativeFallback.set(false);
      fixture.detectChanges();
      await component.initMonaco();

      fixture.destroy();

      expect(contentDisposable.dispose).toHaveBeenCalled();
      expect(mockEditor.dispose).toHaveBeenCalled();
    });
  });

  describe('ITextModel Retention & Undoable Edits', () => {
    let fixture: ComponentFixture<MonacoEditor>;
    let component: MonacoEditor;
    let tabStateRegistry: TabStateRegistryService;
    let mockEditor: any;
    let createdModels: any[];
    let mockMonacoApi: any;

    function createRichMockModel(initialValue: string, uriStr: string) {
      const model: any = {
        uri: { toString: () => uriStr },
        _value: initialValue,
        getValue: vi.fn(() => model._value),
        setValue: vi.fn((val: string) => {
          model._value = val;
        }),
        getFullModelRange: vi.fn(() => ({
          startLineNumber: 1,
          startColumn: 1,
          endLineNumber: 1,
          endColumn: model._value.length + 1,
        })),
        pushStackElement: vi.fn(),
        pushEditOperations: vi.fn((_before: any, edits: Array<{ text: string }>) => {
          model._value = edits[0]?.text ?? '';
          return null;
        }),
        dispose: vi.fn(),
      };
      return model;
    }

    beforeEach(async () => {
      createdModels = [];
      const savedState = { cursorState: [{ position: { lineNumber: 4, column: 2 } }] };

      mockEditor = {
        _model: null as any,
        getModel: vi.fn(() => mockEditor._model),
        setModel: vi.fn((m: any) => {
          mockEditor._model = m;
        }),
        getValue: vi.fn(() => mockEditor._model?.getValue() ?? ''),
        setValue: vi.fn((val: string) => {
          mockEditor._model?.setValue(val);
        }),
        getSelections: vi.fn(() => [{ startLineNumber: 1, startColumn: 1 }]),
        updateOptions: vi.fn(),
        layout: vi.fn(),
        dispose: vi.fn(),
        saveViewState: vi.fn(() => savedState),
        restoreViewState: vi.fn(),
        onDidChangeModelContent: vi.fn(() => ({ dispose: vi.fn() })),
      };

      mockMonacoApi = {
        Uri: {
          parse: vi.fn((str: string) => ({ toString: () => str })),
        },
        editor: {
          create: vi.fn((_container: HTMLElement, opts: any) => {
            mockEditor._model = opts.model ?? null;
            return mockEditor;
          }),
          createModel: vi.fn((val: string, _lang: string, uri?: any) => {
            const m = createRichMockModel(
              val,
              uri?.toString() ?? `inmemory://${createdModels.length}`,
            );
            createdModels.push(m);
            return m;
          }),
          setModelLanguage: vi.fn(),
          remeasureFonts: vi.fn(),
        },
      };

      await TestBed.configureTestingModule({
        imports: [MonacoEditor],
        providers: [
          LayoutService,
          ThemeService,
          StorageService,
          TabStateRegistryService,
          {
            provide: MonacoLoaderService,
            useValue: { loadMonaco: vi.fn(() => Promise.resolve(mockMonacoApi)) },
          },
        ],
      }).compileComponents();

      tabStateRegistry = TestBed.inject(TabStateRegistryService);
      fixture = TestBed.createComponent(MonacoEditor);
      component = fixture.componentInstance;
    });

    it('retains ITextModel in TabStateRegistryService, detaches via setModel(null) on plain toggle, and syncs plain edits via pushEditOperations()', async () => {
      tabStateRegistry.getOrCreateTabState('tab-1', 'text-data-studio');
      fixture.componentRef.setInput('tabId', 'tab-1');
      fixture.componentRef.setInput('modelSlot', 'input');
      fixture.componentRef.setInput('value', 'initial monaco');
      component.useNativeFallback.set(false);
      fixture.detectChanges();
      await component.initMonaco();

      const retained = tabStateRegistry.getTextModel('tab-1', 'input') as any;
      expect(retained).toBeDefined();
      expect(retained.getValue()).toBe('initial monaco');

      // Switch to Plain Text -> saves viewState, detaches via setModel(null), does NOT dispose model
      component.useNativeFallback.set(true);
      fixture.detectChanges();

      expect(mockEditor.saveViewState).toHaveBeenCalled();
      expect(mockEditor.setModel).toHaveBeenCalledWith(null);
      expect(mockEditor.dispose).toHaveBeenCalled();
      expect(retained.dispose).not.toHaveBeenCalled();
      expect(tabStateRegistry.getTabState('tab-1')?.editorViewState).toEqual({
        cursorState: [{ position: { lineNumber: 4, column: 2 } }],
      });

      // Edit in Plain Text
      component.value.set('edited in plain text');
      fixture.detectChanges();

      // Return to Monaco -> reattaches retained model, syncs via pushEditOperations(), restores viewState
      component.useNativeFallback.set(false);
      fixture.detectChanges();
      await component.initMonaco();

      expect(createdModels.length).toBe(1);
      expect(retained.pushEditOperations).toHaveBeenCalled();
      expect(retained.setValue).not.toHaveBeenCalled();
      expect(retained.getValue()).toBe('edited in plain text');
      expect(mockEditor.restoreViewState).toHaveBeenCalledWith({
        cursorState: [{ position: { lineNumber: 4, column: 2 } }],
      });
    });

    it('applies programmatic value changes (e.g. Clear Input) via pushEditOperations() instead of setValue()', async () => {
      fixture.componentRef.setInput('tabId', 'tab-clear');
      fixture.componentRef.setInput('modelSlot', 'input');
      fixture.componentRef.setInput('value', 'keep me undoable');
      component.useNativeFallback.set(false);
      fixture.detectChanges();
      await component.initMonaco();

      const retained = tabStateRegistry.getTextModel('tab-clear', 'input') as any;

      fixture.componentRef.setInput('value', '');
      fixture.detectChanges();

      expect(retained.pushStackElement).toHaveBeenCalled();
      expect(retained.pushEditOperations).toHaveBeenCalled();
      expect(retained.setValue).not.toHaveBeenCalled();
      expect(retained.getValue()).toBe('');
    });

    it('swaps retained models when tabId changes while mounted without mutating previous tab model', async () => {
      fixture.componentRef.setInput('tabId', 'tab-a');
      fixture.componentRef.setInput('value', 'alpha');
      component.useNativeFallback.set(false);
      fixture.detectChanges();
      await component.initMonaco();

      const modelA = tabStateRegistry.getTextModel('tab-a', 'input') as any;
      expect(modelA.getValue()).toBe('alpha');

      fixture.componentRef.setInput('tabId', 'tab-b');
      fixture.componentRef.setInput('value', 'beta');
      fixture.detectChanges();

      const modelB = tabStateRegistry.getTextModel('tab-b', 'input') as any;
      expect(modelB).toBeDefined();
      expect(modelB).not.toBe(modelA);
      expect(modelA.getValue()).toBe('alpha');
      expect(modelA.dispose).not.toHaveBeenCalled();
      expect(modelB.getValue()).toBe('beta');
      expect(mockEditor.setModel).toHaveBeenCalledWith(modelB);
    });

    it('skips model retention and viewState for readOnly output editor', async () => {
      fixture.componentRef.setInput('tabId', 'tab-ro');
      fixture.componentRef.setInput('readOnly', true);
      fixture.componentRef.setInput('value', 'output text');
      component.useNativeFallback.set(false);
      fixture.detectChanges();
      await component.initMonaco();

      expect(tabStateRegistry.getTextModel('tab-ro', 'input')).toBeUndefined();
      expect(createdModels.length).toBe(1);

      fixture.destroy();
      expect(createdModels[0].dispose).toHaveBeenCalled();
    });
  });
});
