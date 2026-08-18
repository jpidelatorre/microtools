import { Component, input, output } from '@angular/core';

export interface ActivityBarItem {
  id: string;
  label: string;
  icon: string;
  badge?: string | number;
}

@Component({
  selector: 'microtools-activity-bar',
  templateUrl: './activity-bar.html',
  styleUrl: './activity-bar.css',
})
export class ActivityBar {
  /** Currently active view ID (e.g. 'tools', 'favorites', 'settings') or null when collapsed */
  readonly activeView = input<string | null>('tools');

  /** Event emitted when an activity bar item is clicked */
  readonly viewToggle = output<string>();

  protected readonly topItems: ActivityBarItem[] = [
    { id: 'tools', label: 'Tool Explorer', icon: '📂' },
    { id: 'favorites', label: 'Favorites & History', icon: '⭐' },
  ];

  protected readonly bottomItems: ActivityBarItem[] = [
    { id: 'settings', label: 'Settings', icon: '⚙️' },
  ];

  protected onItemClick(id: string): void {
    this.viewToggle.emit(id);
  }
}
