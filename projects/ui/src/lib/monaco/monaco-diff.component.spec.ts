import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { LayoutService } from '@microtools/core';
import { MonacoDiffComponent } from './monaco-diff.component';

describe('MonacoDiffComponent', () => {
  let fixture: ComponentFixture<MonacoDiffComponent>;
  let component: MonacoDiffComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MonacoDiffComponent],
      providers: [LayoutService],
    }).compileComponents();

    fixture = TestBed.createComponent(MonacoDiffComponent);
    component = fixture.componentInstance;
    component.useNativeFallback.set(true); // Test native mode in unit test environment
    fixture.detectChanges();
  });

  it('should create and render native side-by-side diff in fallback mode', () => {
    fixture.componentRef.setInput('original', 'line 1');
    fixture.componentRef.setInput('modified', 'line 1 modified');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const textareas = compiled.querySelectorAll('textarea');
    expect(textareas.length).toBe(2);
    expect(textareas[0].value).toBe('line 1');
    expect(textareas[1].value).toBe('line 1 modified');
  });

  it('should toggle fallback mode', () => {
    expect(component.useNativeFallback()).toBe(true);
    component.toggleFallback();
    expect(component.useNativeFallback()).toBe(false);
  });
});
