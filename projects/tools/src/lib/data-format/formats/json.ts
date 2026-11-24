import { DataFormatExtension } from '../format-extension.model';
import { validateByParse } from './validate-by-parse';

function parseJson(text: string): unknown {
  return JSON.parse(text);
}

export const jsonFormatExtension: DataFormatExtension = {
  id: 'json',
  name: 'JSON',
  language: 'json',
  detectPriority: 20,
  parse: parseJson,
  format(data: unknown, indent = 2): string {
    return JSON.stringify(data, null, indent);
  },
  minify(data: unknown): string {
    return JSON.stringify(data);
  },
  validate: validateByParse(parseJson),
  detect(trimmed: string): boolean {
    if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
      return false;
    }
    try {
      JSON.parse(trimmed);
      return true;
    } catch {
      return false;
    }
  },
};
