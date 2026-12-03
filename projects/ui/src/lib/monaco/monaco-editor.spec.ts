import 'fake-indexeddb/auto';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LayoutService, ThemeService, StorageService } from '@microtools/core';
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
});
