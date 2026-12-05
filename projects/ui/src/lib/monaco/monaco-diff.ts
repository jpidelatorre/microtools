import { Component, ElementRef, inject, input, model, output, viewChild } from '@angular/core';
import type * as MonacoType from 'monaco-editor';
import { DiffMetrics } from './diff-metrics';
import { connectMonacoHost } from './host/connect-monaco-host';
import { MonacoDiffViewState } from './host/monaco-host-ports';
import { MonacoShell } from './monaco-shell';

export type { DiffMetrics, MonacoDiffViewState };

@Component({
  selector: 'microtools-monaco-diff',
  imports: [MonacoShell],
  templateUrl: './monaco-diff.html',
  styleUrl: './monaco-diff.css',
})
export class MonacoDiff {
  /** Original (left) text model content */
  readonly original = model<string>('');

  /** Modified (right) text model content */
  readonly modified = model<string>('');

  /** Editor syntax language */
  readonly language = input<string>('plaintext');

  /** Comparison mode: true for side-by-side, false for unified inline */
  readonly renderSideBySide = input<boolean>(true);

  /** Whether to ignore trailing/leading whitespace differences */
  readonly ignoreTrimWhitespace = input<boolean>(true);

  /** Read-only mode override (defaults to false for bidirectional editing) */
  readonly readOnly = input<boolean>(false);

  /** Accessible label for the diff editor region */
  readonly ariaLabel = input<string>('Monaco Diff Editor');

  /** Accessible label for the original pane */
  readonly originalAriaLabel = input<string>('Original text');

  /** Accessible label for the modified pane */
  readonly modifiedAriaLabel = input<string>('Modified text');

  /** Native fallback mode (e.g. testing / low-resource / mobile) */
  readonly useNativeFallback = model<boolean>(false);

  /** Workspace tab ID used to retain raw original/modified models in memory */
  readonly tabId = input<string | null>(null);

  /** Output event emitted when diff metrics are recomputed */
  readonly diffMetricsChange = output<DiffMetrics>();

  private readonly elementRef = inject(ElementRef<HTMLElement>);
  readonly diffContainer = viewChild<ElementRef<HTMLDivElement>>('diffContainer');

  private readonly host = connectMonacoHost({
    container: this.diffContainer,
    original: this.original,
    modified: this.modified,
    language: this.language,
    readOnly: this.readOnly,
    renderSideBySide: this.renderSideBySide,
    ignoreTrimWhitespace: this.ignoreTrimWhitespace,
    ariaLabel: this.ariaLabel,
    originalAriaLabel: this.originalAriaLabel,
    modifiedAriaLabel: this.modifiedAriaLabel,
    tabId: this.tabId,
    useNativeFallback: this.useNativeFallback,
    onDiffMetrics: (metrics) => this.diffMetricsChange.emit(metrics),
  });

  protected readonly isMobile = this.host.isMobile;

  /** Computed line changes from Monaco diff engine */
  readonly lineChanges = this.host.lineChanges;

  /** Aggregated diff metrics (added, removed, changesCount) */
  readonly diffMetrics = this.host.diffMetrics;

  onOriginalInput(event: Event): void {
    this.original.set((event.target as HTMLTextAreaElement).value);
  }

  onModifiedInput(event: Event): void {
    this.modified.set((event.target as HTMLTextAreaElement).value);
  }

  nextChange(): void {
    this.host.nextChange();
  }

  prevChange(): void {
    this.host.prevChange();
  }

  swap(): void {
    const orig = this.original();
    const mod = this.modified();
    this.original.set(mod);
    this.modified.set(orig);
  }

  getDiffEditor(): MonacoType.editor.IStandaloneDiffEditor | null {
    return this.host.getDiffEditor();
  }

  toggleFallback(): void {
    this.useNativeFallback.update((current) => !current);
  }

  focus(): void {
    if (this.useNativeFallback()) {
      const textarea = this.elementRef.nativeElement.querySelector(
        'textarea.native-textarea',
      ) as HTMLTextAreaElement | null;
      textarea?.focus();
      return;
    }

    this.host.focus();
  }
}
