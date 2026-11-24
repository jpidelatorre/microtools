export interface DiffPreprocessorExtension {
  id: string;
  label: string;
  description?: string;
  order?: number;
  transform: (text: string) => string;
}

export const BUILT_IN_DIFF_PREPROCESSORS: readonly DiffPreprocessorExtension[] = [
  {
    id: 'collapseWhitespace',
    label: 'Collapse Whitespace',
    description: 'Collapse runs of spaces and tabs into a single space',
    order: 10,
    transform: (text: string) =>
      text
        .split(/\r?\n/)
        .map((line) => line.replace(/[ \t]+/g, ' '))
        .join('\n'),
  },
  {
    id: 'ignoreCase',
    label: 'Ignore Casing',
    description: 'Normalize all characters to lowercase before comparing',
    order: 20,
    transform: (text: string) => text.toLowerCase(),
  },
  {
    id: 'ignoreEmptyLines',
    label: 'Ignore Blank Lines',
    description: 'Exclude empty or whitespace-only lines from comparison',
    order: 30,
    transform: (text: string) =>
      text
        .split(/\r?\n/)
        .filter((line) => line.trim().length > 0)
        .join('\n'),
  },
];

/**
 * Pure-TS registry of diff preprocessing extensions (ADR-0004).
 * Each extension transforms text non-destructively for Filtered View comparisons.
 */
export class DiffPreprocessingRegistry {
  private readonly extensions = new Map<string, DiffPreprocessorExtension>();

  constructor(extensions: readonly DiffPreprocessorExtension[] = []) {
    for (const extension of extensions) {
      this.register(extension);
    }
  }

  register(extension: DiffPreprocessorExtension): void {
    this.extensions.set(extension.id, extension);
  }

  get(id: string): DiffPreprocessorExtension | undefined {
    return this.extensions.get(id);
  }

  getAll(): DiffPreprocessorExtension[] {
    return Array.from(this.extensions.values()).sort(
      (a, b) => (a.order ?? 100) - (b.order ?? 100)
    );
  }

  apply(text: string, activeFilterIds: readonly string[]): string {
    if (!text) return '';
    if (activeFilterIds.length === 0) return text;

    const activeSet = new Set(activeFilterIds);
    let result = text;
    for (const ext of this.getAll()) {
      if (activeSet.has(ext.id)) {
        result = ext.transform(result);
      }
    }
    return result;
  }
}

export function createDefaultDiffPreprocessingRegistry(): DiffPreprocessingRegistry {
  return new DiffPreprocessingRegistry(BUILT_IN_DIFF_PREPROCESSORS);
}

export const defaultDiffPreprocessingRegistry = createDefaultDiffPreprocessingRegistry();
