import * as YAML from 'yaml';
import { parse as parseToml, stringify as stringifyToml } from 'smol-toml';
import Papa from 'papaparse';
import { XMLParser, XMLBuilder, XMLValidator } from 'fast-xml-parser';

export interface FormatValidationResult {
  valid: boolean;
  error?: string;
  line?: number;
}

export interface DataFormatProvider {
  id: string;
  name: string;
  language: string;
  parse(text: string): unknown;
  format(data: unknown, indent?: number): string;
  minify(data: unknown): string;
  validate(text: string): FormatValidationResult;
}

// 1. JSON Provider
export class JsonFormatProvider implements DataFormatProvider {
  readonly id = 'json';
  readonly name = 'JSON';
  readonly language = 'json';

  parse(text: string): unknown {
    return JSON.parse(text);
  }

  format(data: unknown, indent = 2): string {
    return JSON.stringify(data, null, indent);
  }

  minify(data: unknown): string {
    return JSON.stringify(data);
  }

  validate(text: string): FormatValidationResult {
    try {
      JSON.parse(text);
      return { valid: true };
    } catch (e) {
      return {
        valid: false,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  }
}

// 2. YAML Provider
export class YamlFormatProvider implements DataFormatProvider {
  readonly id = 'yaml';
  readonly name = 'YAML';
  readonly language = 'yaml';

  parse(text: string): unknown {
    return YAML.parse(text);
  }

  format(data: unknown, indent = 2): string {
    return YAML.stringify(data, { indent });
  }

  minify(data: unknown): string {
    // Flow/compact style in YAML
    return YAML.stringify(data, { flowCollectionPadding: false });
  }

  validate(text: string): FormatValidationResult {
    try {
      YAML.parse(text);
      return { valid: true };
    } catch (e) {
      return {
        valid: false,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  }
}

// 3. TOML Provider
export class TomlFormatProvider implements DataFormatProvider {
  readonly id = 'toml';
  readonly name = 'TOML';
  readonly language = 'ini'; // Monaco uses ini for TOML syntax highlighting

  parse(text: string): unknown {
    return parseToml(text);
  }

  format(data: unknown): string {
    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
      // TOML requires top-level table
      return stringifyToml({ data });
    }
    return stringifyToml(data as Record<string, unknown>);
  }

  minify(data: unknown): string {
    return this.format(data);
  }

  validate(text: string): FormatValidationResult {
    try {
      parseToml(text);
      return { valid: true };
    } catch (e) {
      return {
        valid: false,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  }
}

// 4. CSV Provider
export class CsvFormatProvider implements DataFormatProvider {
  readonly id = 'csv';
  readonly name = 'CSV';
  readonly language = 'csv';

  parse(text: string): unknown {
    const result = Papa.parse(text, { header: true, skipEmptyLines: true });
    if (result.errors && result.errors.length > 0 && result.data.length === 0) {
      throw new Error(result.errors[0]?.message ?? 'Invalid CSV');
    }
    return result.data;
  }

  format(data: unknown): string {
    if (Array.isArray(data)) {
      return Papa.unparse(data);
    }
    if (typeof data === 'object' && data !== null) {
      return Papa.unparse([data]);
    }
    return String(data ?? '');
  }

  minify(data: unknown): string {
    return this.format(data);
  }

  validate(text: string): FormatValidationResult {
    try {
      const result = Papa.parse(text, { header: true, skipEmptyLines: true });
      if (result.errors && result.errors.length > 0 && result.data.length === 0) {
        return { valid: false, error: result.errors[0]?.message };
      }
      return { valid: true };
    } catch (e) {
      return { valid: false, error: e instanceof Error ? e.message : String(e) };
    }
  }
}

// 5. XML Provider
export class XmlFormatProvider implements DataFormatProvider {
  readonly id = 'xml';
  readonly name = 'XML';
  readonly language = 'xml';

  private readonly parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
  });

  parse(text: string): unknown {
    const validation = XMLValidator.validate(text);
    if (validation !== true) {
      throw new Error(
        typeof validation === 'object' ? validation.err.msg : 'Invalid XML syntax'
      );
    }
    return this.parser.parse(text);
  }

  format(data: unknown, indent = 2): string {
    const builder = new XMLBuilder({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      format: true,
      indentBy: ' '.repeat(indent),
    });
    // Ensure top-level element if object does not have single root
    const xmlObj =
      typeof data === 'object' && data !== null && !Array.isArray(data) && Object.keys(data).length === 1
        ? data
        : { root: data };
    return builder.build(xmlObj);
  }

  minify(data: unknown): string {
    const builder = new XMLBuilder({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      format: false,
    });
    const xmlObj =
      typeof data === 'object' && data !== null && !Array.isArray(data) && Object.keys(data).length === 1
        ? data
        : { root: data };
    return builder.build(xmlObj);
  }

  validate(text: string): FormatValidationResult {
    const validation = XMLValidator.validate(text);
    if (validation === true) {
      return { valid: true };
    }
    return {
      valid: false,
      error: typeof validation === 'object' ? validation.err.msg : 'Invalid XML syntax',
      line: typeof validation === 'object' ? validation.err.line : undefined,
    };
  }
}

// Central Registry
export class DataFormatRegistry {
  private readonly providers = new Map<string, DataFormatProvider>();

  constructor() {
    this.registerProvider(new JsonFormatProvider());
    this.registerProvider(new YamlFormatProvider());
    this.registerProvider(new TomlFormatProvider());
    this.registerProvider(new CsvFormatProvider());
    this.registerProvider(new XmlFormatProvider());
  }

  registerProvider(provider: DataFormatProvider): void {
    this.providers.set(provider.id, provider);
  }

  getProvider(id: string): DataFormatProvider | undefined {
    return this.providers.get(id);
  }

  getAllProviders(): DataFormatProvider[] {
    return Array.from(this.providers.values());
  }

  /** Convert text between two formats */
  convert(sourceText: string, fromId: string, toId: string, options?: { indent?: number }): string {
    const fromProvider = this.getProvider(fromId);
    if (!fromProvider) {
      throw new Error(`Unsupported source format: ${fromId}`);
    }
    const toProvider = this.getProvider(toId);
    if (!toProvider) {
      throw new Error(`Unsupported target format: ${toId}`);
    }

    const intermediate = fromProvider.parse(sourceText);
    return toProvider.format(intermediate, options?.indent ?? 2);
  }
}

export const defaultFormatRegistry = new DataFormatRegistry();
