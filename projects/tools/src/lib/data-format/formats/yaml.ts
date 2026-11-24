import * as YAML from 'yaml';
import { DataFormatExtension } from '../format-extension.model';
import { validateByParse } from './validate-by-parse';

function parseYaml(text: string): unknown {
  return YAML.parse(text);
}

export const yamlFormatExtension: DataFormatExtension = {
  id: 'yaml',
  name: 'YAML',
  language: 'yaml',
  detectPriority: 50,
  parse: parseYaml,
  format(data: unknown, indent = 2): string {
    return YAML.stringify(data, { indent });
  },
  minify(data: unknown): string {
    return YAML.stringify(data, { collectionStyle: 'flow' });
  },
  validate: validateByParse(parseYaml),
  detect(trimmed: string): boolean {
    try {
      const parsed = YAML.parse(trimmed);
      return typeof parsed === 'object' && parsed !== null;
    } catch {
      return false;
    }
  },
};
