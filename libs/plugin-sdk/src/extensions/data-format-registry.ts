export interface DataFormatProvider {
  id: string;
  name: string;
  extension: string;
  monacoLanguage: string;
  format(content: string, indentSize?: number): { data: string; error?: string };
  minify(content: string): { data: string; error?: string };
  validate(content: string): { valid: boolean; error?: string };
  parse(content: string): any;
}

export interface DataConverterProvider {
  fromFormat: string;
  toFormat: string;
  convert(content: string, indentSize?: number): { data: string; error?: string };
}

export class DataFormatRegistry {
  private static providers = new Map<string, DataFormatProvider>();
  private static converters = new Map<string, DataConverterProvider>();

  static registerProvider(provider: DataFormatProvider): void {
    this.providers.set(provider.id, provider);
  }

  static getProvider(id: string): DataFormatProvider | undefined {
    return this.providers.get(id);
  }

  static getAllProviders(): DataFormatProvider[] {
    return Array.from(this.providers.values());
  }

  static registerConverter(converter: DataConverterProvider): void {
    const key = `${converter.fromFormat}->${converter.toFormat}`;
    this.converters.set(key, converter);
  }

  static getConverter(fromFormat: string, toFormat: string): DataConverterProvider | undefined {
    return this.converters.get(`${fromFormat}->${toFormat}`);
  }
}
