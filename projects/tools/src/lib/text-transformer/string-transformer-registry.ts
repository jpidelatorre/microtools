import {
  toCamelCase,
  toConstantCase,
  toDotCase,
  toKebabCase,
  toPascalCase,
  toSentenceCase,
  toSlug,
  toSnakeCase,
  toTitleCase,
} from './case-transformer';
import {
  decodeBase64,
  decodeBase64Url,
  decodeBinary,
  decodeHex,
  decodeHtml,
  decodeUrl,
  encodeBase64,
  encodeBase64Url,
  encodeBinary,
  encodeHex,
  encodeHtml,
  encodeUrl,
} from './codecs';
import {
  deduplicateLines,
  removeEmptyLines,
  sortLinesAsc,
  sortLinesDesc,
  trimLines,
} from './line-utilities';

export type StringTransformerGroup = 'case' | 'line' | 'codec' | (string & {});

export interface StringTransformerExtension {
  id: string;
  label: string;
  group: StringTransformerGroup;
  description?: string;
  order?: number;
  transform?: (input: string) => string;
  encode?: (input: string) => string;
  decode?: (input: string) => string;
}

function lineByLine(fn: (line: string) => string): (input: string) => string {
  return (input: string) => {
    if (!input) return '';
    return input.split(/\r?\n/).map(fn).join('\n');
  };
}

export const BUILT_IN_STRING_TRANSFORMERS: readonly StringTransformerExtension[] = [
  // Case & Slug
  { id: 'camel', label: 'camelCase', group: 'case', order: 10, transform: lineByLine(toCamelCase) },
  {
    id: 'pascal',
    label: 'PascalCase',
    group: 'case',
    order: 20,
    transform: lineByLine(toPascalCase),
  },
  {
    id: 'snake',
    label: 'snake_case',
    group: 'case',
    order: 30,
    transform: lineByLine(toSnakeCase),
  },
  {
    id: 'constant',
    label: 'CONSTANT_CASE',
    group: 'case',
    order: 40,
    transform: lineByLine(toConstantCase),
  },
  {
    id: 'kebab',
    label: 'kebab-case',
    group: 'case',
    order: 50,
    transform: lineByLine(toKebabCase),
  },
  {
    id: 'title',
    label: 'Title Case',
    group: 'case',
    order: 60,
    transform: lineByLine(toTitleCase),
  },
  {
    id: 'sentence',
    label: 'Sentence case',
    group: 'case',
    order: 70,
    transform: lineByLine(toSentenceCase),
  },
  { id: 'dot', label: 'dot.case', group: 'case', order: 80, transform: lineByLine(toDotCase) },
  {
    id: 'slug',
    label: 'Slugifier (URL-Safe)',
    group: 'case',
    order: 90,
    transform: lineByLine(toSlug),
  },

  // Line Utilities
  { id: 'sort-asc', label: 'Sort Lines (A→Z)', group: 'line', order: 10, transform: sortLinesAsc },
  {
    id: 'sort-desc',
    label: 'Sort Lines (Z→A)',
    group: 'line',
    order: 20,
    transform: sortLinesDesc,
  },
  {
    id: 'dedupe',
    label: 'Deduplicate Lines',
    group: 'line',
    order: 30,
    transform: deduplicateLines,
  },
  {
    id: 'remove-empty',
    label: 'Remove Empty Lines',
    group: 'line',
    order: 40,
    transform: removeEmptyLines,
  },
  { id: 'trim', label: 'Trim Lines', group: 'line', order: 50, transform: trimLines },

  // Encoder / Decoder
  {
    id: 'base64',
    label: 'Base64 (UTF-8)',
    group: 'codec',
    order: 10,
    encode: (s) => encodeBase64(s),
    decode: decodeBase64,
  },
  {
    id: 'base64url',
    label: 'Base64URL (URL-Safe)',
    group: 'codec',
    order: 20,
    encode: encodeBase64Url,
    decode: decodeBase64Url,
  },
  {
    id: 'url',
    label: 'URL Component',
    group: 'codec',
    order: 30,
    encode: encodeUrl,
    decode: decodeUrl,
  },
  {
    id: 'hex',
    label: 'Hexadecimal',
    group: 'codec',
    order: 40,
    encode: (s) => encodeHex(s),
    decode: decodeHex,
  },
  {
    id: 'binary',
    label: 'Binary Bits',
    group: 'codec',
    order: 50,
    encode: encodeBinary,
    decode: decodeBinary,
  },
  {
    id: 'html',
    label: 'HTML Entities',
    group: 'codec',
    order: 60,
    encode: encodeHtml,
    decode: decodeHtml,
  },
];

/**
 * Registry of string transformation extensions grouped by capability
 * (`case`, `line`, `codec`, or custom groups).
 */
export class StringTransformerRegistry {
  private readonly extensions = new Map<string, StringTransformerExtension>();

  constructor(extensions: readonly StringTransformerExtension[] = []) {
    for (const extension of extensions) {
      this.register(extension);
    }
  }

  register(extension: StringTransformerExtension): void {
    this.extensions.set(extension.id, extension);
  }

  get(id: string): StringTransformerExtension | undefined {
    return this.extensions.get(id);
  }

  getAll(): StringTransformerExtension[] {
    return Array.from(this.extensions.values());
  }

  getByGroup(group: StringTransformerGroup): StringTransformerExtension[] {
    return this.getAll()
      .filter((ext) => ext.group === group)
      .sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
  }

  transform(id: string, input: string, direction: 'encode' | 'decode' = 'encode'): string {
    const ext = this.get(id);
    if (!ext) {
      throw new Error(`Unknown string transformer: ${id}`);
    }
    if (direction === 'decode') {
      if (ext.decode) return ext.decode(input);
      if (ext.transform) return ext.transform(input);
      throw new Error(`Transformer "${id}" does not support decoding`);
    }
    if (ext.encode) return ext.encode(input);
    if (ext.transform) return ext.transform(input);
    throw new Error(`Transformer "${id}" does not support encoding or transformation`);
  }
}

export function createDefaultStringTransformerRegistry(): StringTransformerRegistry {
  return new StringTransformerRegistry(BUILT_IN_STRING_TRANSFORMERS);
}

export const defaultStringTransformerRegistry = createDefaultStringTransformerRegistry();
