import { Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { CommandPaletteItem, CommandPaletteService } from '@microtools/core';

export type { CommandPaletteItem };

@Component({
  selector: 'microtools-command-palette',
  templateUrl: './command-palette.html',
  styleUrl: './command-palette.css',
})
export class CommandPalette {
  protected readonly palette = inject(CommandPaletteService);

  /** Search input element reference */
  private readonly inputRef = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  constructor() {
    effect(() => {
      if (this.palette.isOpen()) {
        setTimeout(() => {
          this.inputRef()?.nativeElement.focus();
          this.inputRef()?.nativeElement.select();
        }, 0);
      }
    });
  }

  onInput(event: Event): void {
    this.palette.setQuery((event.target as HTMLInputElement).value);
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown') {
      this.palette.moveSelection(1);
      event.preventDefault();
    } else if (event.key === 'ArrowUp') {
      this.palette.moveSelection(-1);
      event.preventDefault();
    } else if (event.key === 'Enter') {
      this.palette.selectCurrent();
      event.preventDefault();
    } else if (event.key === 'Escape') {
      this.palette.close();
      event.preventDefault();
    }
  }

  onBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('palette-backdrop')) {
      this.palette.close();
    }
  }
}
