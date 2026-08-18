import { Component, input, output, signal } from '@angular/core';

@Component({
  selector: 'microtools-splitter',
  templateUrl: './splitter.html',
  styleUrl: './splitter.css',
})
export class Splitter {
  /** Orientation of the splitter: 'vertical' (col-resize) or 'horizontal' (row-resize) */
  readonly direction = input<'vertical' | 'horizontal'>('vertical');

  /** Invert drag delta (e.g. for bottom drawer where dragging up increases height) */
  readonly invertDrag = input<boolean>(false);

  /** Minimum size threshold in pixels */
  readonly min = input<number>(100);

  /** Maximum size threshold in pixels */
  readonly max = input<number>(800);

  /** Current size in pixels */
  readonly current = input<number>(260);

  /** Snap-to-collapse threshold in pixels */
  readonly snapThreshold = input<number>(140);

  /** Accessible label for screen readers */
  readonly ariaLabel = input<string>('Resize panel');

  /** Disabled state */
  readonly disabled = input<boolean>(false);

  /** Emitted with the calculated new size in pixels during dragging */
  readonly resize = output<number>();

  /** Emitted when double-clicking the splitter to toggle panel collapse */
  readonly collapseToggle = output<void>();

  /** Emitted when drag starts */
  readonly dragStart = output<void>();

  /** Emitted when drag ends */
  readonly dragEnd = output<number>();

  /** Internal dragging state */
  readonly isDragging = signal<boolean>(false);

  private startPointerPos = 0;
  private startSize = 0;

  onPointerDown(event: PointerEvent): void {
    if (this.disabled()) return;

    const target = event.currentTarget as HTMLElement;
    target.setPointerCapture(event.pointerId);

    this.isDragging.set(true);
    this.startSize = this.current();
    this.startPointerPos = this.direction() === 'vertical' ? event.clientX : event.clientY;

    this.dragStart.emit();
    event.preventDefault();
  }

  onPointerMove(event: PointerEvent): void {
    if (!this.isDragging() || this.disabled()) return;

    const currentPos = this.direction() === 'vertical' ? event.clientX : event.clientY;
    let delta = currentPos - this.startPointerPos;

    if (this.invertDrag()) {
      delta = -delta;
    }

    const calculated = this.startSize + delta;
    this.resize.emit(calculated);
  }

  onPointerUp(event: PointerEvent): void {
    if (!this.isDragging()) return;

    const target = event.currentTarget as HTMLElement;
    try {
      target.releasePointerCapture(event.pointerId);
    } catch {
      // ignore if pointer capture was already released
    }

    this.isDragging.set(false);
    this.dragEnd.emit(this.current());
  }

  onDoubleClick(): void {
    if (this.disabled()) return;
    this.collapseToggle.emit();
  }

  onKeydown(event: KeyboardEvent): void {
    if (this.disabled()) return;

    const step = 10;
    if (event.key === 'ArrowLeft' && this.direction() === 'vertical') {
      this.resize.emit(this.current() - step);
      event.preventDefault();
    } else if (event.key === 'ArrowRight' && this.direction() === 'vertical') {
      this.resize.emit(this.current() + step);
      event.preventDefault();
    } else if (event.key === 'ArrowUp' && this.direction() === 'horizontal') {
      this.resize.emit(this.invertDrag() ? this.current() + step : this.current() - step);
      event.preventDefault();
    } else if (event.key === 'ArrowDown' && this.direction() === 'horizontal') {
      this.resize.emit(this.invertDrag() ? this.current() - step : this.current() + step);
      event.preventDefault();
    } else if (event.key === 'Enter' || event.key === ' ') {
      this.collapseToggle.emit();
      event.preventDefault();
    }
  }
}
