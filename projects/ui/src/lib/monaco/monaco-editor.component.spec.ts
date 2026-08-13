import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { LayoutService } from '@microtools/core';
import { MonacoEditorComponent } from './monaco-editor.component';

describe('MonacoEditorComponent', () => {
  let fixture: ComponentFixture<MonacoEditorComponent>;
  let component: MonacoEditorComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MonacoEditorComponent],
      providers: [LayoutService],
    }).compileComponents();

    fixture = TestBed.createComponent(MonacoEditorComponent);
    component = fixture.componentInstance;
    component.useNativeFallback.set(true); // Test native mode in unit test environment
    fixture.detectChanges();
  });

  it('should create and render native textarea in fallback mode', () => {
    expect(component).toBeTruthy();
    const compiled = fixture.nativeElement as HTMLElement;
    const textarea = compiled.querySelector('textarea');
    expect(textarea).toBeTruthy();
  });

  it('should bind value to textarea and propagate changes', () => {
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
    expect(component.useNativeFallback()).toBe(true);
    component.toggleFallback();
    expect(component.useNativeFallback()).toBe(false);
  });
});
