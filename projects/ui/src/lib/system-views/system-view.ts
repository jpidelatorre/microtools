import { Component, input, output } from '@angular/core';
import { CommandDefinition, SystemViewType } from '@microtools/core';
import { AboutView } from './about-view';
import { DocsView } from './docs-view';
import { SettingsView } from './settings-view';
import { ShortcutsView } from './shortcuts-view';

@Component({
  selector: 'microtools-system-view',
  imports: [SettingsView, AboutView, DocsView, ShortcutsView],
  templateUrl: './system-view.html',
  styleUrl: './system-view.css',
})
export class SystemView {
  /** Active system view subview ('settings' | 'about' | 'docs' | 'shortcuts') */
  readonly view = input.required<SystemViewType>();

  /** Available commands list for Shortcuts view */
  readonly commands = input<CommandDefinition[]>([]);

  /** Emitted when a tool link in Docs / Welcome is clicked */
  readonly openTool = output<string>();
}
