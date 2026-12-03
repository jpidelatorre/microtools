import { MicrotoolDefinition, MicrotoolExecutionResult } from '@microtools/plugin-sdk';
import { defaultFormatRegistry, detectFormat, FormatType } from './format-registry';

export type DataOperation = 'format' | 'minify';
export type SourceFormatOption = 'auto' | FormatType;
export type TargetFormatOption = 'same' | FormatType | 'tree';

export interface DataStudioInput {
  sourceText: string;
  sourceFormat: SourceFormatOption | (string & {});
  targetFormat?: TargetFormatOption | (string & {});
  operation?: DataOperation | (string & {});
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
    'Format, minify, inspect structural trees, and convert between JSON, YAML, TOML, and XML with auto-detection and 100% client-side privacy.',
  icon: 'file-code',
  tags: [
    'json',
    'yaml',
    'toml',
    'xml',
    'converter',
    'formatter',
    'beautify',
    'minify',
    'tree',
    'autodetect',
  ],
  workspaceType: 'dual-editor',
  languageConfig: {
    mode: 'dual',
    inputParamId: 'sourceFormat',
    outputParamId: 'targetFormat',
  },
  inputs: [
    {
      id: 'sourceText',
      label: 'Input Data',
      type: 'code',
      role: 'primary',
      defaultValue: DEFAULT_JSON_SAMPLE,
      language: 'json',
      placeholder: 'Paste JSON, YAML, TOML, or XML data here...',
    },
    {
      id: 'sourceFormat',
      label: 'Input Format',
      type: 'select',
      role: 'status-bar',
      defaultValue: 'auto',
      options: [{ label: '⚡ Auto-Detect', value: 'auto' }, ...formatOptions],
    },
    {
      id: 'targetFormat',
      label: 'Output Format',
      type: 'select',
      role: 'status-bar',
      defaultValue: 'same',
      options: [
        { label: 'Same as Input', value: 'same' },
        ...formatOptions,
        { label: 'Tree View', value: 'tree' },
      ],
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
      ],
      visibleWhen: (v) => v['targetFormat'] !== 'tree',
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
      visibleWhen: (v) => v['targetFormat'] !== 'tree' && (v['operation'] ?? 'format') === 'format',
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
    const rawSource = inputs.sourceFormat ?? 'auto';
    const sourceOption: SourceFormatOption =
      rawSource === 'auto' || defaultFormatRegistry.get(rawSource)
        ? (rawSource as SourceFormatOption)
        : 'auto';
    const effectiveSource: FormatType =
      sourceOption === 'auto' ? detectFormat(raw) : (sourceOption as FormatType);

    const rawOperation = inputs.operation ?? 'format';
    let rawTarget = inputs.targetFormat ?? 'same';
    let operation: DataOperation = 'format';

    if (rawOperation === 'tree') {
      rawTarget = 'tree';
      operation = 'format';
    } else if (rawOperation === 'minify') {
      operation = 'minify';
    } else {
      operation = 'format';
    }

    const targetOption: TargetFormatOption =
      rawTarget === 'same' || rawTarget === 'tree' || defaultFormatRegistry.get(rawTarget)
        ? (rawTarget as TargetFormatOption)
        : 'same';

    const effectiveTarget: FormatType =
      targetOption === 'same' || targetOption === 'tree'
        ? effectiveSource
        : (targetOption as FormatType);

    const indent = Number(inputs.indentSize ?? 2);
    const languages = {
      input: getEditorLanguage(effectiveSource),
      output: getEditorLanguage(effectiveTarget),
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
      const errorMessage =
        validation.error ?? `Syntax error in ${effectiveSource.toUpperCase()} input`;
      return {
        output: '',
        isValid: false,
        error: errorMessage,
        diagnostics: [
          {
            id: 'data-format-syntax-error',
            severity: 'error',
            message: errorMessage,
            line: validation.line,
            column: validation.column,
            source: 'data-format',
          },
        ],
        data: null,
        languages,
        metadata,
      };
    }

    try {
      const parsed = extension.parse(raw);
      const targetExtension = defaultFormatRegistry.get(effectiveTarget) ?? extension;

      if (effectiveTarget === effectiveSource) {
        if (operation === 'minify') {
          const minified = extension.minifySource
            ? extension.minifySource(raw)
            : targetExtension.minify(parsed);
          return {
            output: minified,
            isValid: true,
            data: parsed,
            languages,
            metadata,
          };
        }

        const formatted = extension.formatSource
          ? extension.formatSource(raw, indent)
          : targetExtension.format(parsed, indent);
        return {
          output: formatted,
          isValid: true,
          data: parsed,
          languages,
          metadata,
        };
      }

      if (operation === 'minify') {
        return {
          output: targetExtension.minify(parsed),
          isValid: true,
          data: parsed,
          languages,
          metadata,
        };
      }

      const converted = defaultFormatRegistry.convert(raw, effectiveSource, effectiveTarget, {
        indent,
      });
      return {
        output: converted,
        isValid: true,
        data: parsed,
        languages,
        metadata,
      };
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      return {
        output: '',
        isValid: false,
        error: errorMessage,
        diagnostics: [
          {
            id: 'data-format-execution-error',
            severity: 'error',
            message: errorMessage,
            source: 'data-format',
          },
        ],
        data: null,
        languages,
        metadata,
      };
    }
  },
};
