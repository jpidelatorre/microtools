import { Component, input, output } from '@angular/core';
import { DeviceTier } from '@microtools/core';
import { Splitter } from '../splitter/splitter';

@Component({
  selector: 'microtools-ide-shell',
  imports: [Splitter],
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

  /** 3-tier device form-factor classification */
  readonly deviceTier = input<DeviceTier>('desktop');

  /** Responsive mobile mode override */
  readonly isMobile = input<boolean>(false);

  /** Responsive tablet mode override */
  readonly isTablet = input<boolean>(false);

  /** Minimum and maximum limits for sidebar resizing */
  readonly sidebarMinWidth = input<number>(180);
  readonly sidebarMaxWidth = input<number>(800);

  /** Minimum and maximum limits for auxiliary resizing */
  readonly auxiliaryMinHeight = input<number>(100);
  readonly auxiliaryMaxHeight = input<number>(600);

  /** Event emitted when sidebar visibility changes */
  readonly sidebarVisibleChange = output<boolean>();

  /** Event emitted when auxiliary panel visibility changes */
  readonly auxiliaryVisibleChange = output<boolean>();

  /** Event emitted when user resizes sidebar via continuous splitter */
  readonly sidebarResize = output<number>();

  /** Event emitted when user double-clicks sidebar splitter to toggle collapse */
  readonly sidebarCollapseToggle = output<void>();

  /** Event emitted when user resizes auxiliary panel via continuous splitter */
  readonly auxiliaryResize = output<number>();

  /** Event emitted when user double-clicks auxiliary splitter to toggle collapse */
  readonly auxiliaryCollapseToggle = output<void>();

  /** Event emitted when user clicks the overlay drawer backdrop to dismiss */
  readonly backdropClick = output<void>();

  /** Event emitted when user clicks the auxiliary bottom sheet backdrop to dismiss */
  readonly auxiliaryBackdropClick = output<void>();
}
