import { Component, input, output } from '@angular/core';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';

@Component({
  selector: 'microtools-workspace-welcome',
  templateUrl: './workspace-welcome.html',
  styleUrl: './workspace-welcome.css',
})
export class WorkspaceWelcome {
  /** Available tools list */
  readonly tools = input<MicrotoolDefinition[]>([]);

  /** Emitted when a tool card launcher is clicked */
  readonly toolSelect = output<string>();

  onToolClick(toolId: string): void {
    this.toolSelect.emit(toolId);
  }
}
