export type FormatType = 'json' | 'yaml' | 'toml' | 'xml';

export interface FormatValidationResult {
  valid: boolean;
  error?: string;
  line?: number;
  column?: number;
}

export interface DataFormatExtension {
  readonly id: string;
  readonly name: string;
  readonly language: string;
  readonly detectPriority?: number;
  parse(text: string): unknown;
  format(data: unknown, indent?: number): string;
  minify(data: unknown): string;
  formatSource?(text: string, indent?: number): string;
  minifySource?(text: string): string;
  validate(text: string): FormatValidationResult;
  detect?(trimmed: string): boolean;
}
