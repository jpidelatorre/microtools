import 'fake-indexeddb/auto';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  LayoutService,
  StorageService,
  TabStateRegistryService,
  ThemeService,
} from '@microtools/core';
import { createFakeMonacoHostPorts, FakeMonacoHostEnv } from './host/monaco-host.fake';
import { MonacoEditor } from './monaco-editor';
import { MonacoLoaderService } from './monaco-loader';

describe('MonacoEditor', () => {
  let fake: FakeMonacoHostEnv;
  let fixture: ComponentFixture<MonacoEditor>;
  let component: MonacoEditor;

  beforeEach(async () => {
    fake = createFakeMonacoHostPorts();

    await TestBed.configureTestingModule({
      imports: [MonacoEditor],
      providers: [
        LayoutService,
        ThemeService,
        StorageService,
        {
          provide: MonacoLoaderService,
          useValue: { loadMonaco: fake.ports.monacoLoader.load },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MonacoEditor);
    component = fixture.componentInstance;
  });

  describe('Native Fallback Mode', () => {
    it('should render native textarea and bind value in fallback mode', () => {
      component.useNativeFallback.set(true);
      fixture.componentRef.setInput('value', 'initial text');
      fixture.detectChanges();

      const textarea = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
      expect(textarea).toBeTruthy();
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
  });

  describe('Angular Host Bridge Wiring', () => {
    it('should mount via MonacoLoaderService and propagate model edits to value()', async () => {
      fixture.componentRef.setInput('value', 'initial monaco value');
      fixture.componentRef.setInput('language', 'json');
      fixture.detectChanges();
      await fixture.whenStable();
      await Promise.resolve();

      const editor = fake.monaco.lastEditor;
      expect(editor).toBeDefined();
      expect(editor?.getValue()).toBe('initial monaco value');

      editor?.getModel()?.simulateUserEdit('edited in monaco');
      expect(component.value()).toBe('edited in monaco');
    });

    it('should fall back to native textarea when MonacoLoaderService rejects', async () => {
      fake.monaco.failNextLoad(new Error('load failed'));
      fixture.detectChanges();
      await fixture.whenStable();
      await Promise.resolve();

      expect(component.useNativeFallback()).toBe(true);
    });

    it('should register TabStateRegistryService view-state capture when tabId is set and not readOnly', async () => {
      const tabState = TestBed.inject(TabStateRegistryService);
      fixture.componentRef.setInput('tabId', 'tab-1');
      fixture.componentRef.setInput('modelSlot', 'input');
      fixture.componentRef.setInput('readOnly', false);
      fixture.detectChanges();
      await fixture.whenStable();
      await Promise.resolve();

      const savedViewState = { cursorState: [{ position: { lineNumber: 4, column: 2 } }] };
      fake.monaco.lastEditor?.setSimulatedViewState(savedViewState);

      expect(tabState.captureActiveViewState()).toEqual({
        editorViewState: savedViewState,
      });
    });
  });
});
