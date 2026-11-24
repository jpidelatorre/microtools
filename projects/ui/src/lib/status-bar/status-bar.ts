import { Component, computed, inject, input, output } from '@angular/core';
import { ExecutionMetric, NetworkStatusService, getToolIcon } from '@microtools/core';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';

@Component({
  selector: 'microtools-status-bar',
  templateUrl: './status-bar.html',
  styleUrl: './status-bar.css',
})
export class StatusBar {
  private readonly networkService = inject(NetworkStatusService);
  readonly isOnline = this.networkService.isOnline;

  readonly problemCount = input<number>(0);
  readonly metrics = input<ExecutionMetric | null>(null);
  readonly activeTool = input<MicrotoolDefinition | null>(null);
  readonly statusLabel = input<string | null>(null);
  readonly inputLanguage = input<string>('plaintext');
  readonly outputLanguage = input<string>('plaintext');

  readonly problemsClick = output<void>();
  readonly metricsClick = output<void>();

  readonly toolIcon = computed<string>(() => {
    const tool = this.activeTool();
    return tool ? getToolIcon(tool.icon) : '';
  });

  readonly modeMetadata = computed<string>(() => {
    const custom = this.statusLabel()?.trim();
    if (custom) return custom;
    if (!this.activeTool()) return '';

    const inLang = this.inputLanguage();
    const outLang = this.outputLanguage();
    if (inLang && outLang && inLang !== outLang) {
      return `${inLang.toUpperCase()} → ${outLang.toUpperCase()}`;
    }
    return (inLang || outLang || '').toUpperCase();
  });
}
