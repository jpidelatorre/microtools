import { Component, input, output } from '@angular/core';
import { AuxiliaryTab, DiagnosticProblem, ExecutionMetric, OutputLogEntry } from '@microtools/core';

@Component({
  selector: 'microtools-auxiliary-panel',
  templateUrl: './auxiliary-panel.html',
  styleUrl: './auxiliary-panel.css',
})
export class AuxiliaryPanel {
  /** Active selected sub-tab */
  readonly activeTab = input<AuxiliaryTab>('problems');

  /** List of syntax / runtime diagnostic problems */
  readonly problems = input<DiagnosticProblem[]>([]);

  /** Execution metric data for the latest transformation */
  readonly metrics = input<ExecutionMetric | null>(null);

  /** Historical log of tool execution operations */
  readonly logs = input<OutputLogEntry[]>([]);

  /** Emitted when user selects a different sub-tab */
  readonly tabChange = output<AuxiliaryTab>();

  /** Emitted when user clicks Clear Logs */
  readonly clearLogs = output<void>();

  /** Emitted when user clicks close/collapse button */
  readonly close = output<void>();

  selectTab(tab: AuxiliaryTab): void {
    this.tabChange.emit(tab);
  }

  formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  formatTime(timestamp: number): string {
    const d = new Date(timestamp);
    return d.toLocaleTimeString([], {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }
}
