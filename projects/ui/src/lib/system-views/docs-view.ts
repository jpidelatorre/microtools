import { Component, output } from '@angular/core';

@Component({
  selector: 'microtools-docs-view',
  templateUrl: './docs-view.html',
  styleUrls: ['./system-view-shared.css', './docs-view.css'],
})
export class DocsView {
  /** Emitted when a tool link is clicked */
  readonly openTool = output<string>();
}
