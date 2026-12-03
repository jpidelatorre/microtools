import { Component, computed, inject, input, output } from '@angular/core';
import {
  ExecutionMetric,
  NetworkStatusService,
  StatusBarLanguageState,
  getToolIcon,
} from '@microtools/core';
import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import {
  getCompactLanguageLabel,
  getLanguageDisplayLabel,
} from '../language-selector/language-labels';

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
  readonly languageState = input<StatusBarLanguageState>({ mode: 'none' });
  readonly editorMode = input<'monaco' | 'plain'>('monaco');

  readonly problemsClick = output<void>();
  readonly metricsClick = output<void>();
  readonly languageClick = output<void>();
  readonly outputLanguageClick = output<void>();
  readonly editorModeToggle = output<void>();

  readonly toolIcon = computed<string>(() => {
    const tool = this.activeTool();
    return tool ? getToolIcon(tool.icon) : '';
  });

  readonly singleLanguageLabel = computed<string>(() => {
    const state = this.languageState();
    if (state.mode !== 'single') return '';
    return this.formatLanguageLabel(state.resolved, state.isAutoDetected);
  });

  readonly dualInputLabel = computed<string>(() => {
    const state = this.languageState();
    if (state.mode !== 'dual') return '';
    return this.formatLanguageLabel(state.inputResolved, state.isInputAutoDetected);
  });

  readonly dualOutputLabel = computed<string>(() => {
    const state = this.languageState();
    if (state.mode !== 'dual') return '';
    return getCompactLanguageLabel(state.outputSelected);
  });

  private formatLanguageLabel(id: string, isAutoDetected: boolean): string {
    const label = getLanguageDisplayLabel(id);
    return isAutoDetected ? `⚡ ${label}` : label;
  }
}
