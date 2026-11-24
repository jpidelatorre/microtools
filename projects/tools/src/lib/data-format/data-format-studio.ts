import { MicrotoolDefinition, MicrotoolExecutionResult } from '@microtools/plugin-sdk';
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

const formatOptions = defaultFormatRegistry.getAll().map((ext) => ({
  label: ext.name,
  value: ext.id,
}));

function getEditorLanguage(formatId: string): string {
  return defaultFormatRegistry.get(formatId)?.language ?? formatId;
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

export const dataFormatStudio: MicrotoolDefinition<
  DataStudioInput,
  MicrotoolExecutionResult<unknown>
> = {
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
      role: 'primary',
      defaultValue: DEFAULT_JSON_SAMPLE,
      language: 'json',
      placeholder: 'Paste JSON, YAML, TOML, CSV, or XML data here...',
    },
    {
      id: 'sourceFormat',
      label: 'Input Format',
      type: 'select',
      role: 'option',
      defaultValue: 'auto',
      options: [{ label: '⚡ Auto-Detect', value: 'auto' }, ...formatOptions],
    },
    {
      id: 'targetFormat',
      label: 'Output Format',
      type: 'select',
      role: 'option',
      defaultValue: 'json',
      options: formatOptions,
    },
    {
      id: 'operation',
      label: 'Operation',
      type: 'select',
      role: 'option',
      ariaLabel: 'Data Operation',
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
      type: 'select',
      role: 'option',
      ariaLabel: 'Indent Spaces',
      defaultValue: 2,
      options: [
        { label: '2 Spaces', value: 2 },
        { label: '4 Spaces', value: 4 },
      ],
      visibleWhen: (v) => v['operation'] === 'format' || v['operation'] === 'convert',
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
  execute: (inputs: DataStudioInput): MicrotoolExecutionResult<unknown> => {
    const raw = (inputs.sourceText ?? '').trim();
    const sourceOption = inputs.sourceFormat ?? 'auto';
    const effectiveSource: FormatType =
      sourceOption === 'auto' ? detectFormat(raw) : sourceOption;
    const targetFormat = inputs.targetFormat ?? effectiveSource;
    const operation = inputs.operation ?? 'format';
    const indent = Number(inputs.indentSize ?? 2);
    const languages = {
      input: getEditorLanguage(effectiveSource),
      output: getEditorLanguage(targetFormat),
    };
    const metadata = { detectedFormat: effectiveSource };

    if (!raw) {
      return {
        output: '',
        isValid: true,
        data: null,
        languages,
        metadata,
      };
    }

    const extension = defaultFormatRegistry.get(effectiveSource);
    if (!extension) {
      return {
        output: '',
        isValid: false,
        error: `Unknown source format: ${effectiveSource}`,
        data: null,
        languages,
        metadata,
      };
    }

    const validation = extension.validate(raw);
    if (!validation.valid) {
      return {
        output: '',
        isValid: false,
        error: validation.error ?? `Syntax error in ${effectiveSource.toUpperCase()} input`,
        data: null,
        languages,
        metadata,
      };
    }

    try {
      const parsed = extension.parse(raw);
      const targetExtension = defaultFormatRegistry.get(targetFormat) ?? extension;

      if (operation === 'minify') {
        return {
          output: targetExtension.minify(parsed),
          isValid: true,
          data: parsed,
          languages,
          metadata,
        };
      }

      if (operation === 'convert' || (targetFormat && targetFormat !== effectiveSource)) {
        const converted = defaultFormatRegistry.convert(raw, effectiveSource, targetFormat, {
          indent,
        });
        return {
          output: converted,
          isValid: true,
          data: parsed,
          languages,
          metadata,
        };
      }

      const formatted = targetExtension.format(parsed, indent);
      return {
        output: formatted,
        isValid: true,
        data: parsed,
        languages,
        metadata,
      };
    } catch (e) {
      return {
        output: '',
        isValid: false,
        error: e instanceof Error ? e.message : String(e),
        data: null,
        languages,
        metadata,
      };
    }
  },
};
