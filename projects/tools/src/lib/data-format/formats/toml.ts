import { parse as parseToml, stringify as stringifyToml } from 'smol-toml';
import { DataFormatExtension } from '../format-extension.model';
import { formatTomlSource, minifyTomlSource } from './toml-formatter';
import { validateByParse } from './validate-by-parse';

const TOML_HINT_REGEX = /^(\[[a-zA-Z0-9_."'-]+\]|[a-zA-Z0-9_-]+\s*=\s*)/m;

function stringifyData(data: unknown): string {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return stringifyToml({ data });
  }
  return stringifyToml(data as Record<string, unknown>);
}

export const tomlFormatExtension: DataFormatExtension = {
  id: 'toml',
  name: 'TOML',
  language: 'toml',
  detectPriority: 30,
  parse(text: string): unknown {
    return parseToml(text);
  },
  format(data: unknown, indent = 2): string {
    return formatTomlSource(stringifyData(data), indent);
  },
  minify(data: unknown): string {
    return minifyTomlSource(stringifyData(data));
  },
  formatSource(text: string, indent = 2): string {
    return formatTomlSource(text, indent);
  },
  minifySource(text: string): string {
    return minifyTomlSource(text);
  },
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
