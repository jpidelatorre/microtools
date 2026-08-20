import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import { defaultFormatRegistry, detectFormat, FormatType } from './format-registry';

export type DataOperation = 'format' | 'minify' | 'convert' | 'tree';
export type SourceFormatOption = 'auto' | FormatType;

export interface DataStudioInput {
  sourceText: string;
  sourceFormat: SourceFormatOption;
  targetFormat?: FormatType;
  operation?: DataOperation;
  indentSize?: number;
}

export interface DataStudioOutput {
  output: string;
  parsedData: unknown;
  detectedFormat?: FormatType;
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
    'Format, minify, inspect structural trees, and convert between JSON, YAML, TOML, CSV, and XML with auto-detection and 100% client-side privacy.',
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
    'autodetect',
  ],
  workspaceType: 'dual-editor',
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
      label: 'Input Format',
      type: 'select',
      defaultValue: 'auto',
      options: [
        { label: '⚡ Auto-Detect', value: 'auto' },
        { label: 'JSON', value: 'json' },
        { label: 'YAML', value: 'yaml' },
        { label: 'TOML', value: 'toml' },
        { label: 'CSV', value: 'csv' },
        { label: 'XML', value: 'xml' },
      ],
    },
    {
      id: 'targetFormat',
      label: 'Output Format',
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
    const sourceOption = inputs.sourceFormat ?? 'auto';
    const effectiveSource: FormatType =
      sourceOption === 'auto' ? detectFormat(raw) : sourceOption;
    const targetFormat = inputs.targetFormat ?? effectiveSource;
    const operation = inputs.operation ?? 'format';
    const indent = Number(inputs.indentSize ?? 2);

    if (!raw) {
      return {
        output: '',
        parsedData: null,
        detectedFormat: effectiveSource,
        isValid: true,
      };
    }

    const provider = defaultFormatRegistry.getProvider(effectiveSource);
    if (!provider) {
      return {
        output: '',
        parsedData: null,
        detectedFormat: effectiveSource,
        isValid: false,
        error: `Unknown source format: ${effectiveSource}`,
      };
    }

    // Validate input syntax
    const validation = provider.validate(raw);
    if (!validation.valid) {
      return {
        output: '',
        parsedData: null,
        detectedFormat: effectiveSource,
        isValid: false,
        error: validation.error ?? `Syntax error in ${effectiveSource.toUpperCase()} input`,
      };
    }

    try {
      const parsed = provider.parse(raw);
      const targetProvider = defaultFormatRegistry.getProvider(targetFormat) ?? provider;

      if (operation === 'minify') {
        return {
          output: targetProvider.minify(parsed),
          parsedData: parsed,
          detectedFormat: effectiveSource,
          isValid: true,
        };
      }

      if (operation === 'convert' || (targetFormat && targetFormat !== effectiveSource)) {
        const converted = defaultFormatRegistry.convert(raw, effectiveSource, targetFormat, {
          indent,
        });
        return {
          output: converted,
          parsedData: parsed,
          detectedFormat: effectiveSource,
          isValid: true,
        };
      }

      // Default: format / tree
      const formatted = targetProvider.format(parsed, indent);
      return {
        output: formatted,
        parsedData: parsed,
        detectedFormat: effectiveSource,
        isValid: true,
      };
    } catch (e) {
      return {
        output: '',
        parsedData: null,
        detectedFormat: effectiveSource,
        isValid: false,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  },
};
