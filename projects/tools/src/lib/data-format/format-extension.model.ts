export type FormatType = 'json' | 'yaml' | 'toml' | 'csv' | 'xml';

export interface FormatValidationResult {
  valid: boolean;
  error?: string;
  line?: number;
}

export interface DataFormatExtension {
  readonly id: string;
  readonly name: string;
  readonly language: string;
  readonly detectPriority?: number;
  parse(text: string): unknown;
  format(data: unknown, indent?: number): string;
  minify(data: unknown): string;
  validate(text: string): FormatValidationResult;
  detect?(trimmed: string): boolean;
}
