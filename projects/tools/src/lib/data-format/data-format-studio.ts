import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import { defaultFormatRegistry } from './format-registry';

export type DataOperation = 'format' | 'minify' | 'convert' | 'tree';
export type FormatType = 'json' | 'yaml' | 'toml' | 'csv' | 'xml';

export interface DataStudioInput {
  sourceText: string;
  sourceFormat: FormatType;
  targetFormat?: FormatType;
  operation?: DataOperation;
  indentSize?: number;
}

export interface DataStudioOutput {
  output: string;
  parsedData: unknown;
  isValid: boolean;
  error?: string;
}

const DEFAULT_JSON_SAMPLE = `{
  "name": "Microtools",
  "version": "1.0.0",
  "private": true,
  "features": [
    "100% Client-Side",
    "Offline PWA",
    "Zero Server Latency"
  ],
  "author": {
    "organization": "Microtools Suite",
    "license": "MIT"
  }
}`;

export const dataFormatStudio: MicrotoolDefinition<DataStudioInput, DataStudioOutput> = {
  id: 'text-data-studio',
  name: 'Data Format Studio',
  category: 'text',
  description:
    'Format, minify, inspect structural trees, and convert between JSON, YAML, TOML, CSV, and XML with 100% client-side privacy.',
  icon: 'file-code',
  tags: [
    'json',
    'yaml',
    'toml',
    'csv',
    'xml',
    'converter',
    'formatter',
    'beautify',
    'minify',
    'tree',
  ],
  inputs: [
    {
      id: 'sourceText',
      label: 'Input Data',
      type: 'code',
      defaultValue: DEFAULT_JSON_SAMPLE,
      language: 'json',
      placeholder: 'Paste JSON, YAML, TOML, CSV, or XML data here...',
    },
    {
      id: 'sourceFormat',
      label: 'Source Format',
      type: 'select',
      defaultValue: 'json',
      options: [
        { label: 'JSON', value: 'json' },
        { label: 'YAML', value: 'yaml' },
        { label: 'TOML', value: 'toml' },
        { label: 'CSV', value: 'csv' },
        { label: 'XML', value: 'xml' },
      ],
    },
    {
      id: 'targetFormat',
      label: 'Target Format (for conversion)',
      type: 'select',
      defaultValue: 'yaml',
      options: [
        { label: 'JSON', value: 'json' },
        { label: 'YAML', value: 'yaml' },
        { label: 'TOML', value: 'toml' },
        { label: 'CSV', value: 'csv' },
        { label: 'XML', value: 'xml' },
      ],
    },
    {
      id: 'operation',
      label: 'Operation',
      type: 'select',
      defaultValue: 'format',
      options: [
        { label: 'Beautify / Format', value: 'format' },
        { label: 'Minify / Compact', value: 'minify' },
        { label: 'Convert Format', value: 'convert' },
        { label: 'Tree View', value: 'tree' },
      ],
    },
    {
      id: 'indentSize',
      label: 'Indent Size',
      type: 'number',
      defaultValue: 2,
    },
  ],
  outputs: [
    {
      id: 'output',
      label: 'Processed Output',
      type: 'code',
      language: 'json',
    },
  ],
  execute: (inputs: DataStudioInput): DataStudioOutput => {
    const raw = (inputs.sourceText ?? '').trim();
    const sourceFormat = inputs.sourceFormat ?? 'json';
    const targetFormat = inputs.targetFormat ?? 'yaml';
    const operation = inputs.operation ?? 'format';
    const indent = Number(inputs.indentSize ?? 2);

    if (!raw) {
      return {
        output: '',
        parsedData: null,
        isValid: true,
      };
    }

    const provider = defaultFormatRegistry.getProvider(sourceFormat);
    if (!provider) {
      return {
        output: '',
        parsedData: null,
        isValid: false,
        error: `Unknown source format: ${sourceFormat}`,
      };
    }

    // Validate input syntax
    const validation = provider.validate(raw);
    if (!validation.valid) {
      return {
        output: '',
        parsedData: null,
        isValid: false,
        error: validation.error ?? 'Syntax error in source data',
      };
    }

    try {
      const parsed = provider.parse(raw);

      if (operation === 'minify') {
        return {
          output: provider.minify(parsed),
          parsedData: parsed,
          isValid: true,
        };
      }

      if (operation === 'convert') {
        const converted = defaultFormatRegistry.convert(raw, sourceFormat, targetFormat, {
          indent,
        });
        return {
          output: converted,
          parsedData: parsed,
          isValid: true,
        };
      }

      // Default: format / tree
      const formatted = provider.format(parsed, indent);
      return {
        output: formatted,
        parsedData: parsed,
        isValid: true,
      };
    } catch (e) {
      return {
        output: '',
        parsedData: null,
        isValid: false,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  },
};
