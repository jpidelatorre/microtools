import { Component, input, output } from '@angular/core';

@Component({
  selector: 'microtools-ide-shell',
  templateUrl: './ide-shell.html',
  styleUrl: './ide-shell.css',
})
export class IdeShell {
  /** Controls visibility of the Primary Side Bar */
  readonly sidebarVisible = input<boolean>(true);

  /** Controls visibility of the bottom Auxiliary Panel */
  readonly auxiliaryVisible = input<boolean>(false);

  /** Width in pixels for the Primary Side Bar */
  readonly sidebarWidth = input<number>(260);

  /** Height in pixels for the bottom Auxiliary Panel */
  readonly auxiliaryHeight = input<number>(160);

  /** Responsive mobile mode override */
  readonly isMobile = input<boolean>(false);

  /** Event emitted when sidebar visibility changes */
  readonly sidebarVisibleChange = output<boolean>();

  /** Event emitted when auxiliary panel visibility changes */
  readonly auxiliaryVisibleChange = output<boolean>();
}
