import 'fake-indexeddb/auto';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { LayoutService, ThemeService, StorageService } from '@microtools/core';
import { MonacoEditor } from './monaco-editor';
import * as monacoLoader from './monaco-loader';

describe('MonacoEditor', () => {
  afterEach(() => {
    monacoLoader.setMonacoLoaderPromise(null);
  });

  describe('Native Fallback Mode', () => {
    let fixture: ComponentFixture<MonacoEditor>;
    let component: MonacoEditor;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [MonacoEditor],
        providers: [LayoutService, ThemeService, StorageService],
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
    let contentListener: (() => void) | null = null;
    let contentDisposable: { dispose: ReturnType<typeof vi.fn> };

    beforeEach(async () => {
      contentListener = null;
      contentDisposable = { dispose: vi.fn() };
      mockModel = { uri: 'inmemory://model/1' };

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
        onDidChangeModelContent: vi.fn((cb: () => void) => {
          contentListener = cb;
          return contentDisposable;
        }),
      };

      mockMonacoApi = {
        editor: {
          create: vi.fn(() => mockEditor),
          setModelLanguage: vi.fn(),
        },
      };

      monacoLoader.setMonacoLoaderPromise(Promise.resolve(mockMonacoApi as any));

      await TestBed.configureTestingModule({
        imports: [MonacoEditor],
        providers: [LayoutService, ThemeService, StorageService],
      }).compileComponents();

      fixture = TestBed.createComponent(MonacoEditor);
      component = fixture.componentInstance;
    });

    it('should initialize Monaco editor and sync values bidirectionally', async () => {
      component.useNativeFallback.set(false);
      fixture.componentRef.setInput('value', 'initial monaco value');
      fixture.detectChanges();

      await component.initMonaco();
      expect(mockMonacoApi.editor.create).toHaveBeenCalled();

      mockEditor._value = 'edited inside monaco';
      contentListener!();
      expect(component.value()).toBe('edited inside monaco');

      component.value.set('updated from signal');
      fixture.detectChanges();
      expect(mockEditor.setValue).toHaveBeenCalledWith('updated from signal');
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
