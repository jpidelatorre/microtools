import { DataFormatExtension } from '../format-extension.model';
import { jsonFormatExtension } from './json';
import { tomlFormatExtension } from './toml';
import { xmlFormatExtension } from './xml';
import { yamlFormatExtension } from './yaml';

export {
  jsonFormatExtension,
  yamlFormatExtension,
  tomlFormatExtension,
  xmlFormatExtension,
};

export const BUILT_IN_FORMAT_EXTENSIONS: readonly DataFormatExtension[] = [
  jsonFormatExtension,
  yamlFormatExtension,
  tomlFormatExtension,
  xmlFormatExtension,
];
