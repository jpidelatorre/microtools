import { DataFormatExtension } from '../format-extension.model';
import { csvFormatExtension } from './csv';
import { jsonFormatExtension } from './json';
import { tomlFormatExtension } from './toml';
import { xmlFormatExtension } from './xml';
import { yamlFormatExtension } from './yaml';

export {
  jsonFormatExtension,
  yamlFormatExtension,
  tomlFormatExtension,
  csvFormatExtension,
  xmlFormatExtension,
};

export const BUILT_IN_FORMAT_EXTENSIONS: readonly DataFormatExtension[] = [
  jsonFormatExtension,
  yamlFormatExtension,
  tomlFormatExtension,
  csvFormatExtension,
  xmlFormatExtension,
];
