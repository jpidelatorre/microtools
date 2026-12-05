import { Component, ElementRef, input, model, viewChild } from '@angular/core';
import { connectMonacoHost } from './host/connect-monaco-host';
import { getAdaptiveMonacoOptions } from './monaco-config';
import { MonacoShell } from './monaco-shell';

@Component({
  selector: 'microtools-monaco-editor',
  imports: [MonacoShell],
  templateUrl: './monaco-editor.html',
  styleUrl: './monaco-editor.css',
})
export class MonacoEditor {
  readonly value = model<string>('');
  readonly language = input<string>('plaintext');
  readonly readOnly = input<boolean>(false);
  readonly placeholder = input<string>('');
  readonly ariaLabel = input<string>('Code and text editor');
  readonly tabId = input<string | null>(null);
  readonly modelSlot = input<string>('input');
  readonly useNativeFallback = model<boolean>(false);

  readonly editorContainer = viewChild<ElementRef<HTMLDivElement>>('editorContainer');

  private readonly host = connectMonacoHost({
    container: this.editorContainer,
    value: this.value,
    language: this.language,
    readOnly: this.readOnly,
    ariaLabel: this.ariaLabel,
    tabId: this.tabId,
    modelSlot: this.modelSlot,
    useNativeFallback: this.useNativeFallback,
  });

  toggleFallback(): void {
    this.useNativeFallback.update((current) => !current);
  }

  onNativeInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    this.value.set(target.value);
  }

  getAdaptiveOptions() {
    return getAdaptiveMonacoOptions({
      isMobile: this.host.isMobile(),
      language: this.language(),
      readOnly: this.readOnly(),
    });
  }
}
