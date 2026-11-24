import {
  DiagnosticProblem,
  MicrotoolDefinition,
  MicrotoolExecutionResult,
} from '@microtools/plugin-sdk';
import { defaultStringTransformerRegistry } from './string-transformer-registry';
import { defaultTokenDecoderRegistry, TokenDecodeResult } from './token-decoder-registry';

export type TransformCategory = 'case' | 'line' | 'codec' | 'token' | 'jwt';
export type NormalizedTransformCategory = 'case' | 'line' | 'codec' | 'token';
export type CodecDirection = 'encode' | 'decode';
export type TokenViewMode = 'visual' | 'raw';

export interface CasePreviewItem {
  id: string;
  label: string;
  value: string;
}

export interface CaseAllData {
  kind: 'case-all';
  items: CasePreviewItem[];
}

export type TransformerResultData = CaseAllData | TokenDecodeResult | undefined;

export interface TransformerInput {
  inputText: string;
  transformCategory?: TransformCategory;
  caseType?: string;
  lineOperation?: string;
  codecType?: string;
  codecDirection?: CodecDirection;
  tokenFormat?: string;
  tokenViewMode?: TokenViewMode;
}

export function normalizeTransformCategory(raw?: string): NormalizedTransformCategory {
  if (raw === 'jwt' || raw === 'token') return 'token';
  if (raw === 'line' || raw === 'codec' || raw === 'case') return raw;
  return 'case';
}

function buildTextTransformerDiagnostic(
  severity: 'error' | 'warning',
  message: string,
  id: string
): DiagnosticProblem {
  return {
    id,
    severity,
    message,
    source: 'text-transformer',
  };
}

function executeCaseTransform(
  raw: string,
  requestedId: string | undefined,
  languages: { input: string; output: string }
): MicrotoolExecutionResult<TransformerResultData> {
  const caseExtensions = defaultStringTransformerRegistry.getByGroup('case');

  if (requestedId === 'all') {
    const items: CasePreviewItem[] = caseExtensions.map((ext) => ({
      id: ext.id,
      label: ext.label,
      value: defaultStringTransformerRegistry.transform(ext.id, raw),
    }));
    const output = items.map((item) => `${item.label}: ${item.value}`).join('\n');
    return {
      output,
      isValid: true,
      data: { kind: 'case-all', items },
      languages,
    };
  }

  const fallbackId = caseExtensions[0]?.id ?? 'camel';
  const resolvedId = caseExtensions.some((e) => e.id === requestedId)
    ? (requestedId as string)
    : fallbackId;

  return {
    output: defaultStringTransformerRegistry.transform(resolvedId, raw),
    isValid: true,
    data: undefined,
    languages,
  };
}

function executeLineTransform(
  raw: string,
  requestedId: string | undefined,
  languages: { input: string; output: string }
): MicrotoolExecutionResult<TransformerResultData> {
  const lineExtensions = defaultStringTransformerRegistry.getByGroup('line');
  const fallbackId = lineExtensions[0]?.id ?? 'sort-asc';
  const resolvedId = lineExtensions.some((e) => e.id === requestedId)
    ? (requestedId as string)
    : fallbackId;

  return {
    output: defaultStringTransformerRegistry.transform(resolvedId, raw),
    isValid: true,
    data: undefined,
    languages,
  };
}

function executeCodecTransform(
  raw: string,
  requestedId: string | undefined,
  direction: CodecDirection,
  languages: { input: string; output: string }
): MicrotoolExecutionResult<TransformerResultData> {
  const codecExtensions = defaultStringTransformerRegistry.getByGroup('codec');
  const fallbackId = codecExtensions[0]?.id ?? 'base64';
  const resolvedId = codecExtensions.some((e) => e.id === requestedId)
    ? (requestedId as string)
    : fallbackId;

  return {
    output: defaultStringTransformerRegistry.transform(resolvedId, raw, direction),
    isValid: true,
    data: undefined,
    languages,
  };
}

function executeTokenDecode(
  raw: string,
  requestedFormat: string | undefined,
  languages: { input: string; output: string }
): MicrotoolExecutionResult<TransformerResultData> {
  const decoders = defaultTokenDecoderRegistry.getAll();
  const fallbackId = decoders[0]?.id ?? 'jwt';
  const resolvedId = decoders.some((d) => d.id === requestedFormat)
    ? (requestedFormat as string)
    : fallbackId;

  const decoded = defaultTokenDecoderRegistry.decode(resolvedId, raw);

  if (!decoded.isValid) {
    const errorMessage = decoded.error ?? 'Failed to decode token';
    return {
      output: '',
      isValid: false,
      error: errorMessage,
      diagnostics: [
        buildTextTransformerDiagnostic('error', errorMessage, 'text-transformer-token-error'),
      ],
      data: decoded,
      languages,
    };
  }

  const warnings = decoded.warnings ?? [];
  const diagnostics: DiagnosticProblem[] | undefined =
    warnings.length > 0
      ? warnings.map((msg, idx) =>
          buildTextTransformerDiagnostic('warning', msg, `text-transformer-token-warning-${idx}`)
        )
      : undefined;

  const rawJsonPayload: Record<string, unknown> = {
    tokenType: decoded.tokenType,
    status: decoded.status,
  };
  for (const section of decoded.sections) {
    rawJsonPayload[section.id] = section.data;
  }
  rawJsonPayload['claims'] = decoded.claims;
  if (decoded.signature) {
    rawJsonPayload['signature'] = decoded.signature;
  }

  return {
    output: JSON.stringify(rawJsonPayload, null, 2),
    isValid: true,
    diagnostics,
    data: decoded,
    languages,
  };
}

export const textTransformerStudio: MicrotoolDefinition<
  TransformerInput,
  MicrotoolExecutionResult<TransformerResultData>
> = {
  id: 'text-transformer-studio',
  name: 'Text Transformer & Decoder',
  category: 'text',
  description:
    'Convert text case styles, run line utilities, encode/decode Base64/Base64URL/URL/Hex/Binary/HTML, and inspect JWT tokens with zero network requests.',
  icon: 'bolt',
  tags: [
    'case',
    'slug',
    'line',
    'sort',
    'dedupe',
    'base64',
    'base64url',
    'jwt',
    'token',
    'url',
    'hex',
    'html',
    'encoder',
    'decoder',
    'transformer',
  ],
  workspaceType: 'dual-editor',
  inputs: [
    {
      id: 'inputText',
      label: 'Input Text / Token',
      type: 'text',
      role: 'primary',
      defaultValue: 'hello_world_variable',
      placeholder: 'Enter text, encoded string, or JWT token...',
    },
    {
      id: 'transformCategory',
      label: 'Category',
      type: 'select',
      role: 'option',
      ariaLabel: 'Transform Category',
      defaultValue: 'case',
      options: [
        { label: 'Case & Slug', value: 'case' },
        { label: 'Line Utilities', value: 'line' },
        { label: 'Encoder / Decoder', value: 'codec' },
        { label: 'Token Inspector', value: 'token' },
      ],
    },
    {
      id: 'caseType',
      label: 'Case Style',
      type: 'select',
      role: 'option',
      defaultValue: 'camel',
      options: [
        ...defaultStringTransformerRegistry
          .getByGroup('case')
          .map((ext) => ({ label: ext.label, value: ext.id })),
        { label: 'All Case Styles', value: 'all' },
      ],
      visibleWhen: (v) =>
        normalizeTransformCategory(v['transformCategory'] as string | undefined) === 'case',
    },
    {
      id: 'lineOperation',
      label: 'Line Utility',
      type: 'select',
      role: 'option',
      defaultValue: defaultStringTransformerRegistry.getByGroup('line')[0]?.id ?? 'sort-asc',
      options: defaultStringTransformerRegistry
        .getByGroup('line')
        .map((ext) => ({ label: ext.label, value: ext.id })),
      visibleWhen: (v) =>
        normalizeTransformCategory(v['transformCategory'] as string | undefined) === 'line',
    },
    {
      id: 'codecType',
      label: 'Codec Format',
      type: 'select',
      role: 'option',
      defaultValue: defaultStringTransformerRegistry.getByGroup('codec')[0]?.id ?? 'base64',
      options: defaultStringTransformerRegistry
        .getByGroup('codec')
        .map((ext) => ({ label: ext.label, value: ext.id })),
      visibleWhen: (v) =>
        normalizeTransformCategory(v['transformCategory'] as string | undefined) === 'codec',
    },
    {
      id: 'codecDirection',
      label: 'Direction',
      type: 'select',
      role: 'option',
      ariaLabel: 'Codec Direction',
      defaultValue: 'encode',
      options: [
        { label: 'Encode', value: 'encode' },
        { label: 'Decode', value: 'decode' },
      ],
      visibleWhen: (v) =>
        normalizeTransformCategory(v['transformCategory'] as string | undefined) === 'codec',
    },
    {
      id: 'tokenFormat',
      label: 'Token Format',
      type: 'select',
      role: 'option',
      defaultValue: defaultTokenDecoderRegistry.getAll()[0]?.id ?? 'jwt',
      options: defaultTokenDecoderRegistry
        .getAll()
        .map((ext) => ({ label: ext.label, value: ext.id })),
      visibleWhen: (v) =>
        normalizeTransformCategory(v['transformCategory'] as string | undefined) === 'token' &&
        defaultTokenDecoderRegistry.getAll().length > 1,
    },
    {
      id: 'tokenViewMode',
      label: 'View Mode',
      type: 'select',
      role: 'option',
      defaultValue: 'visual',
      options: [
        { label: 'Visual Cards', value: 'visual' },
        { label: 'Raw JSON', value: 'raw' },
      ],
      visibleWhen: (v) =>
        normalizeTransformCategory(v['transformCategory'] as string | undefined) === 'token',
    },
  ],
  outputs: [
    {
      id: 'output',
      label: 'Transformed Output',
      type: 'text',
    },
  ],
  execute: (
    inputs: TransformerInput
  ): MicrotoolExecutionResult<TransformerResultData> => {
    const raw = inputs.inputText ?? '';
    const category = normalizeTransformCategory(inputs.transformCategory);
    const languages = {
      input: 'plaintext',
      output: category === 'token' ? 'json' : 'plaintext',
    };

    if (!raw) {
      return { output: '', isValid: true, data: undefined, languages };
    }

    try {
      if (category === 'case') {
        return executeCaseTransform(raw, inputs.caseType, languages);
      }
      if (category === 'line') {
        return executeLineTransform(raw, inputs.lineOperation, languages);
      }
      if (category === 'codec') {
        return executeCodecTransform(
          raw,
          inputs.codecType,
          inputs.codecDirection ?? 'encode',
          languages
        );
      }
      return executeTokenDecode(raw, inputs.tokenFormat, languages);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      return {
        output: '',
        isValid: false,
        error: message,
        diagnostics: [
          buildTextTransformerDiagnostic('error', message, 'text-transformer-error'),
        ],
        data: undefined,
        languages,
      };
    }
  },
};
