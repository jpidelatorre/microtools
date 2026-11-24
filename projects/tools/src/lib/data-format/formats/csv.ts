import Papa from 'papaparse';
import { DataFormatExtension, FormatValidationResult } from '../format-extension.model';

function formatCsv(data: unknown): string {
  if (Array.isArray(data)) {
    return Papa.unparse(data);
  }
  if (typeof data === 'object' && data !== null) {
    return Papa.unparse([data]);
  }
  return String(data ?? '');
}

export const csvFormatExtension: DataFormatExtension = {
  id: 'csv',
  name: 'CSV',
  language: 'csv',
  detectPriority: 40,
  parse(text: string): unknown {
    const result = Papa.parse(text, { header: true, skipEmptyLines: true });
    if (result.errors && result.errors.length > 0 && result.data.length === 0) {
      throw new Error(result.errors[0]?.message ?? 'Invalid CSV');
    }
    return result.data;
  },
  format: formatCsv,
  minify: formatCsv,
  validate(text: string): FormatValidationResult {
    try {
      const result = Papa.parse(text, { header: true, skipEmptyLines: true });
      if (result.errors && result.errors.length > 0 && result.data.length === 0) {
        return { valid: false, error: result.errors[0]?.message };
      }
      return { valid: true };
    } catch (e) {
      return { valid: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  detect(trimmed: string): boolean {
    if (!trimmed.includes('\n') || (!trimmed.includes(',') && !trimmed.includes(';'))) {
      return false;
    }
    try {
      const parsed = Papa.parse(trimmed, { header: true, skipEmptyLines: true });
      return (
        Boolean(parsed.meta.fields) &&
        parsed.meta.fields!.length >= 2 &&
        parsed.data.length >= 1 &&
        parsed.errors.length === 0
      );
    } catch {
      return false;
    }
  },
};
