import { LanguageFormatValidator } from '@microtools/core';
import {
  tomlFormatExtension,
  xmlFormatExtension,
  yamlFormatExtension,
} from './format-registry';

/**
 * Stage-1 structured-data format validators registered for LanguageDetectionService.
 * Uses the existing bundled parsers (`fast-xml-parser`, `smol-toml`, `yaml`) with
 * a multi-line / document-marker guard on YAML so single-line JS/TS/CSS is not misclassified.
 */
export const builtInLanguageFormatValidators: readonly LanguageFormatValidator[] = [
  {
    id: 'xml',
    priority: 10,
    validate: (text: string) => xmlFormatExtension.detect?.(text) ?? false,
  },
  {
    id: 'toml',
    priority: 30,
    validate: (text: string) => tomlFormatExtension.detect?.(text) ?? false,
  },
  {
    id: 'yaml',
    priority: 50,
    validate: (text: string) => {
      if (!text.includes('\n') && !text.startsWith('---')) {
        return false;
      }
      return yamlFormatExtension.detect?.(text) ?? false;
    },
  },
];
