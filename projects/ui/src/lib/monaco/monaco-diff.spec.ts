import 'fake-indexeddb/auto';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LayoutService,
  StorageService,
  TabStateRegistryService,
  ThemeService,
} from '@microtools/core';
import { createFakeMonacoHostPorts, FakeMonacoHostEnv } from './host/monaco-host.fake';
import { DiffMetrics, MonacoDiff } from './monaco-diff';
import { MonacoLoaderService } from './monaco-loader';

describe('MonacoDiff', () => {
  let fake: FakeMonacoHostEnv;
  let fixture: ComponentFixture<MonacoDiff>;
  let component: MonacoDiff;

  beforeEach(async () => {
    fake = createFakeMonacoHostPorts();

    await TestBed.configureTestingModule({
      imports: [MonacoDiff],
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

    fixture = TestBed.createComponent(MonacoDiff);
    component = fixture.componentInstance;
  });

  describe('Native Fallback Mode', () => {
    it('should render side-by-side textareas and bind original/modified in fallback mode', () => {
      component.useNativeFallback.set(true);
      fixture.componentRef.setInput('original', 'line 1');
      fixture.componentRef.setInput('modified', 'line 1 modified');
      fixture.detectChanges();

      const textareas = fixture.nativeElement.querySelectorAll('textarea');
      expect(textareas.length).toBe(2);
      expect(textareas[0].value).toBe('line 1');
      expect(textareas[1].value).toBe('line 1 modified');

      textareas[0].value = 'new original text';
      textareas[0].dispatchEvent(new Event('input'));
      expect(component.original()).toBe('new original text');

      textareas[1].value = 'new modified text';
      textareas[1].dispatchEvent(new Event('input'));
      expect(component.modified()).toBe('new modified text');
    });

    it('should respect readOnly and per-pane ariaLabel inputs in fallback mode', () => {
      fixture.componentRef.setInput('readOnly', true);
      fixture.componentRef.setInput('ariaLabel', 'Custom Diff Region');
      fixture.componentRef.setInput('originalAriaLabel', 'Left source pane');
      fixture.componentRef.setInput('modifiedAriaLabel', 'Right target pane');
      component.useNativeFallback.set(true);
      fixture.detectChanges();

      const textareas = fixture.nativeElement.querySelectorAll('textarea');
      expect(textareas[0].readOnly).toBe(true);
      expect(textareas[1].readOnly).toBe(true);
      expect(textareas[0].getAttribute('aria-label')).toBe('Left source pane');
      expect(textareas[1].getAttribute('aria-label')).toBe('Right target pane');

      component.useNativeFallback.set(false);
      fixture.detectChanges();

      const container = fixture.nativeElement.querySelector(
        '.monaco-diff-container',
      ) as HTMLElement;
      expect(container.getAttribute('aria-label')).toBe('Custom Diff Region');
    });

    it('should toggle fallback mode, swap contents, and focus fallback textarea', () => {
      component.useNativeFallback.set(true);
      fixture.detectChanges();

      const textareas = fixture.nativeElement.querySelectorAll('textarea');
      const focusSpy = vi.spyOn(textareas[0], 'focus');
      component.focus();
      expect(focusSpy).toHaveBeenCalledTimes(1);

      component.original.set('Alpha');
      component.modified.set('Beta');
      component.swap();
      expect(component.original()).toBe('Beta');
      expect(component.modified()).toBe('Alpha');

      component.toggleFallback();
      expect(component.useNativeFallback()).toBe(false);
    });
  });

  describe('Angular Host Bridge Wiring', () => {
    it('should mount via MonacoLoaderService, propagate edits, emit diffMetrics, and delegate navigation', async () => {
      const emittedMetrics: DiffMetrics[] = [];
      component.diffMetricsChange.subscribe((m) => emittedMetrics.push(m));

      fixture.componentRef.setInput('original', 'a\nb');
      fixture.componentRef.setInput('modified', 'a\nc');
      fixture.detectChanges();
      await fixture.whenStable();
      await Promise.resolve();

      const diffEditor = fake.monaco.lastDiffEditor;
      expect(diffEditor).toBeDefined();
      expect(component.getDiffEditor()).toBe(diffEditor);

      diffEditor?.getOriginalEditor().getModel()?.simulateUserEdit('left edited');
      diffEditor?.getModifiedEditor().getModel()?.simulateUserEdit('right edited');
      expect(component.original()).toBe('left edited');
      expect(component.modified()).toBe('right edited');

      diffEditor?.emitDiffUpdate([
        {
          originalStartLineNumber: 2,
          originalEndLineNumber: 2,
          modifiedStartLineNumber: 2,
          modifiedEndLineNumber: 2,
          charChanges: undefined,
        },
      ]);
      expect(component.lineChanges().length).toBe(1);
      expect(component.diffMetrics().changesCount).toBe(1);
      expect(emittedMetrics.at(-1)?.changesCount).toBe(1);

      component.nextChange();
      component.prevChange();
      expect(diffEditor?.goToDiffCalls).toEqual(['next', 'previous']);

      component.focus();
      expect(diffEditor?.getModifiedEditor().focusCount).toBeGreaterThan(0);
    });

    it('should fall back to native textareas when MonacoLoaderService rejects', async () => {
      fake.monaco.failNextLoad(new Error('load failed'));
      fixture.detectChanges();
      await fixture.whenStable();
      await Promise.resolve();

      expect(component.useNativeFallback()).toBe(true);
    });

    it('should register TabStateRegistryService view-state capture when tabId is set and not readOnly', async () => {
      const tabState = TestBed.inject(TabStateRegistryService);
      fixture.componentRef.setInput('tabId', 'diff-tab-1');
      fixture.componentRef.setInput('readOnly', false);
      fixture.detectChanges();
      await fixture.whenStable();
      await Promise.resolve();

      fake.monaco.lastDiffEditor?.getOriginalEditor().setSimulatedViewState({ line: 1 });
      fake.monaco.lastDiffEditor?.getModifiedEditor().setSimulatedViewState({ line: 2 });

      expect(tabState.captureActiveViewState()).toEqual({
        diffEditorViewState: {
          original: { line: 1 },
          modified: { line: 2 },
        },
      });
    });
  });
});
