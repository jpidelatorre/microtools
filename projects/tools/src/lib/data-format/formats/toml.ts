import { parse as parseToml, stringify as stringifyToml } from 'smol-toml';
import { DataFormatExtension } from '../format-extension.model';
import { validateByParse } from './validate-by-parse';

const TOML_HINT_REGEX = /^(\[[a-zA-Z0-9_."'-]+\]|[a-zA-Z0-9_-]+\s*=\s*)/m;

function formatToml(data: unknown): string {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return stringifyToml({ data });
  }
  return stringifyToml(data as Record<string, unknown>);
}

export const tomlFormatExtension: DataFormatExtension = {
  id: 'toml',
  name: 'TOML',
  language: 'ini', // Monaco uses ini for TOML syntax highlighting
  detectPriority: 30,
  parse(text: string): unknown {
    return parseToml(text);
  },
  format: formatToml,
  minify: formatToml,
  validate: validateByParse(parseToml),
  detect(trimmed: string): boolean {
    if (!TOML_HINT_REGEX.test(trimmed)) {
      return false;
    }
    try {
      parseToml(trimmed);
      return true;
    } catch {
      return false;
    }
  },
};
