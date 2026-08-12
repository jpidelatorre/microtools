import { DataFormatProvider, DataFormatRegistry } from '@microtools/plugin-sdk';

export const JsonFormatProvider: DataFormatProvider = {
  id: 'json',
  name: 'JSON',
  extension: '.json',
  monacoLanguage: 'json',

  format(content: string, indentSize: number = 2): { data: string; error?: string } {
    try {
      if (!content.trim()) return { data: '' };
      const parsed = JSON.parse(content);
      return { data: JSON.stringify(parsed, null, indentSize) };
    } catch (err: any) {
      return { data: content, error: `Invalid JSON: ${err.message}` };
    }
  },

  minify(content: string): { data: string; error?: string } {
    try {
      if (!content.trim()) return { data: '' };
      const parsed = JSON.parse(content);
      return { data: JSON.stringify(parsed) };
    } catch (err: any) {
      return { data: content, error: `Invalid JSON: ${err.message}` };
    }
  },

  validate(content: string): { valid: boolean; error?: string } {
    try {
      if (!content.trim()) return { valid: true };
      JSON.parse(content);
      return { valid: true };
    } catch (err: any) {
      return { valid: false, error: err.message };
    }
  },

  parse(content: string): any {
    return JSON.parse(content);
  }
};

DataFormatRegistry.registerProvider(JsonFormatProvider);
