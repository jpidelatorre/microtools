import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { Splitter } from './splitter';

@Component({
  imports: [Splitter],
  template: `
    <microtools-splitter
      [direction]="direction()"
      [invertDrag]="invertDrag()"
      [min]="min()"
      [max]="max()"
      [current]="current()"
      [snapThreshold]="snapThreshold()"
      (resize)="onResize($event)"
      (collapseToggle)="onCollapseToggle()"
    />
  `,
})
class TestHostComponent {
  readonly direction = signal<'vertical' | 'horizontal'>('vertical');
  readonly invertDrag = signal<boolean>(false);
  readonly min = signal<number>(180);
  readonly max = signal<number>(600);
  readonly current = signal<number>(260);
  readonly snapThreshold = signal<number>(140);

  lastResizedValue: number | null = null;
  toggleCalled = false;

  onResize(val: number): void {
    this.lastResizedValue = val;
  }

  onCollapseToggle(): void {
    this.toggleCalled = true;
  }
}

describe('Splitter Component', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let hostComponent: TestHostComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    hostComponent = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should render separator element with ARIA semantics', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const separator = compiled.querySelector('[role="separator"]');

    expect(separator).toBeTruthy();
    expect(separator?.getAttribute('aria-orientation')).toBe('vertical');
    expect(separator?.getAttribute('aria-valuenow')).toBe('260');
    expect(separator?.getAttribute('aria-valuemin')).toBe('180');
    expect(separator?.getAttribute('aria-valuemax')).toBe('600');
  });

  it('should handle pointer drag and calculate resized dimensions', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const separator = compiled.querySelector('[role="separator"]') as HTMLElement;

    // Mock pointer capture methods on Element prototype if missing in jsdom
    if (!separator.setPointerCapture) {
      separator.setPointerCapture = () => {};
      separator.releasePointerCapture = () => {};
    }

    separator.dispatchEvent(
      new PointerEvent('pointerdown', {
        clientX: 300,
        clientY: 200,
        pointerId: 1,
      }),
    );
    fixture.detectChanges();

    separator.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: 350,
        clientY: 200,
        pointerId: 1,
      }),
    );
    fixture.detectChanges();

    // Start 260 + (350 - 300) = 310
    expect(hostComponent.lastResizedValue).toBe(310);

    separator.dispatchEvent(
      new PointerEvent('pointerup', {
        clientX: 350,
        clientY: 200,
        pointerId: 1,
      }),
    );
    fixture.detectChanges();
  });

  it('should handle inverted drag delta for horizontal bottom panels', () => {
    hostComponent.direction.set('horizontal');
    hostComponent.invertDrag.set(true);
    hostComponent.current.set(160);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const separator = compiled.querySelector('[role="separator"]') as HTMLElement;

    if (!separator.setPointerCapture) {
      separator.setPointerCapture = () => {};
      separator.releasePointerCapture = () => {};
    }

    // Pointer starts at Y=500
    separator.dispatchEvent(
      new PointerEvent('pointerdown', {
        clientX: 200,
        clientY: 500,
        pointerId: 1,
      }),
    );
    fixture.detectChanges();

    // Pointer dragged UP to Y=450 (delta = -50, inverted delta = +50)
    separator.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: 200,
        clientY: 450,
        pointerId: 1,
      }),
    );
    fixture.detectChanges();

    // Start 160 + 50 = 210
    expect(hostComponent.lastResizedValue).toBe(210);
  });

  it('should emit collapseToggle event on double-click', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const separator = compiled.querySelector('[role="separator"]') as HTMLElement;

    separator.dispatchEvent(new MouseEvent('dblclick'));
    fixture.detectChanges();

    expect(hostComponent.toggleCalled).toBe(true);
  });

  it('should support keyboard arrow navigation to resize and Enter to toggle collapse', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const separator = compiled.querySelector('[role="separator"]') as HTMLElement;

    separator.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    fixture.detectChanges();
    expect(hostComponent.lastResizedValue).toBe(270);

    separator.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    fixture.detectChanges();
    expect(hostComponent.lastResizedValue).toBe(250);

    separator.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();
    expect(hostComponent.toggleCalled).toBe(true);
  });
});
