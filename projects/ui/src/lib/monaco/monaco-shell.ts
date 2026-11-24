import { Component, input, output } from '@angular/core';

@Component({
  selector: 'microtools-monaco-shell',
  templateUrl: './monaco-shell.html',
  styleUrl: './monaco-shell.css',
})
export class MonacoShell {
  readonly badge = input.required<string>();
  readonly useNativeFallback = input<boolean>(false);
  readonly fallbackLabel = input<string>('📄 Plain Text');
  readonly monacoLabel = input<string>('📝 Monaco');
  readonly switchToMonacoAriaLabel = input<string>('Switch to Monaco Editor');
  readonly switchToFallbackAriaLabel = input<string>('Switch to Native Textarea');

  readonly toggleFallback = output<void>();
}
