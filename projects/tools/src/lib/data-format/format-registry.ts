import { DataFormatExtension, FormatType, FormatValidationResult } from './format-extension.model';
import {
  BUILT_IN_FORMAT_EXTENSIONS,
  csvFormatExtension,
  jsonFormatExtension,
  tomlFormatExtension,
  xmlFormatExtension,
  yamlFormatExtension,
} from './formats';

export type { DataFormatExtension, FormatType, FormatValidationResult };
export {
  BUILT_IN_FORMAT_EXTENSIONS,
  csvFormatExtension,
  jsonFormatExtension,
  tomlFormatExtension,
  xmlFormatExtension,
  yamlFormatExtension,
};

/**
 * Registry of data format extensions supporting registration, lookup,
 * priority-ordered format detection, and cross-format conversion.
 */
export class DataFormatRegistry {
  private readonly extensions = new Map<string, DataFormatExtension>();

  constructor(extensions: readonly DataFormatExtension[] = []) {
    for (const extension of extensions) {
      this.register(extension);
    }
  }

  register(extension: DataFormatExtension): void {
    this.extensions.set(extension.id, extension);
  }

  get(id: string): DataFormatExtension | undefined {
    return this.extensions.get(id);
  }

  getAll(): DataFormatExtension[] {
    return Array.from(this.extensions.values());
  }

  /**
   * Detects the format of input text by running registered extension detectors
   * in ascending `detectPriority` order, returning `fallback` if empty or unmatched.
   */
  detect(text: string, fallback: FormatType = 'json'): FormatType {
    const trimmed = (text ?? '').trim();
    if (!trimmed) {
      return fallback;
    }

    const candidates = this.getAll()
      .filter((ext) => typeof ext.detect === 'function')
      .sort((a, b) => (a.detectPriority ?? 100) - (b.detectPriority ?? 100));

    for (const extension of candidates) {
      if (extension.detect!(trimmed)) {
        return extension.id as FormatType;
      }
    }

    return fallback;
  }

  /** Converts text between two registered formats. */
  convert(sourceText: string, fromId: string, toId: string, options?: { indent?: number }): string {
    const fromExtension = this.get(fromId);
    if (!fromExtension) {
      throw new Error(`Unsupported source format: ${fromId}`);
    }
    const toExtension = this.get(toId);
    if (!toExtension) {
      throw new Error(`Unsupported target format: ${toId}`);
    }

    const intermediate = fromExtension.parse(sourceText);
    return toExtension.format(intermediate, options?.indent ?? 2);
  }
}

export function createDefaultFormatRegistry(): DataFormatRegistry {
  return new DataFormatRegistry(BUILT_IN_FORMAT_EXTENSIONS);
}

export const defaultFormatRegistry = createDefaultFormatRegistry();

/** Detects format of input text using the default registry, defaulting to JSON. */
export function detectFormat(text: string): FormatType {
  return defaultFormatRegistry.detect(text);
}
