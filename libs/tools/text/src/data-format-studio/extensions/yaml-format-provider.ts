import { DataFormatProvider, DataFormatRegistry } from '@microtools/plugin-sdk';
import YAML from 'yaml';

export const YamlFormatProvider: DataFormatProvider = {
  id: 'yaml',
  name: 'YAML',
  extension: '.yaml',
  monacoLanguage: 'yaml',

  format(content: string, indentSize: number = 2): { data: string; error?: string } {
    try {
      if (!content.trim()) return { data: '' };
      const parsed = YAML.parse(content);
      return { data: YAML.stringify(parsed, { indent: indentSize }) };
    } catch (err: any) {
      return { data: content, error: `Invalid YAML: ${err.message}` };
    }
  },

  minify(content: string): { data: string; error?: string } {
    try {
      if (!content.trim()) return { data: '' };
      const parsed = YAML.parse(content);
      return { data: YAML.stringify(parsed, { flowLevel: 1 }) };
    } catch (err: any) {
      return { data: content, error: `Invalid YAML: ${err.message}` };
    }
  },

  validate(content: string): { valid: boolean; error?: string } {
    try {
      if (!content.trim()) return { valid: true };
      YAML.parse(content);
      return { valid: true };
    } catch (err: any) {
      return { valid: false, error: err.message };
    }
  },

  parse(content: string): any {
    return YAML.parse(content);
  }
};

DataFormatRegistry.registerProvider(YamlFormatProvider);
