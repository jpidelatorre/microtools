export type CaseType =
  | 'camel'
  | 'pascal'
  | 'snake'
  | 'constant'
  | 'kebab'
  | 'title'
  | 'sentence'
  | 'dot'
  | 'slug';

export function splitWords(text: string): string[] {
  if (!text) return [];
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/[-_.\s/\\:]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function toCamelCase(text: string): string {
  const words = splitWords(text);
  if (words.length === 0) return '';
  return words
    .map((w, i) =>
      i === 0
        ? w.toLowerCase()
        : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
    )
    .join('');
}

export function toPascalCase(text: string): string {
  const words = splitWords(text);
  if (words.length === 0) return '';
  return words
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join('');
}

export function toSnakeCase(text: string): string {
  const words = splitWords(text);
  return words.map((w) => w.toLowerCase()).join('_');
}

export function toConstantCase(text: string): string {
  const words = splitWords(text);
  return words.map((w) => w.toUpperCase()).join('_');
}

export function toKebabCase(text: string): string {
  const words = splitWords(text);
  return words.map((w) => w.toLowerCase()).join('-');
}

export function toTitleCase(text: string): string {
  const words = splitWords(text);
  return words
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

export function toSentenceCase(text: string): string {
  if (!text) return '';
  // Split on sentence terminators (. ! ?)
  return text
    .toLowerCase()
    .replace(/(^\s*|[.!?]\s+)([a-z])/g, (_, p1, p2) => p1 + p2.toUpperCase());
}

export function toDotCase(text: string): string {
  const words = splitWords(text);
  return words.map((w) => w.toLowerCase()).join('.');
}

/**
 * Converts text into a URL-safe ASCII slug by stripping diacritics and
 * replacing non-alphanumeric runs with hyphens.
 */
export function toSlug(text: string): string {
  if (!text) return '';
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const CASE_TRANSFORMERS: Record<CaseType, (text: string) => string> = {
  camel: toCamelCase,
  pascal: toPascalCase,
  snake: toSnakeCase,
  constant: toConstantCase,
  kebab: toKebabCase,
  title: toTitleCase,
  sentence: toSentenceCase,
  dot: toDotCase,
  slug: toSlug,
};

export function transformCase(text: string, targetCase: CaseType): string {
  const fn = CASE_TRANSFORMERS[targetCase];
  if (!fn) return text;
  if (!text) return '';
  return text.split(/\r?\n/).map(fn).join('\n');
}
