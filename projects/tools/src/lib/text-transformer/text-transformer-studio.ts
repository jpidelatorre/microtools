import { MicrotoolDefinition } from '@microtools/plugin-sdk';
import { CaseType, transformCase } from './case-transformer';
import {
  decodeBase64,
  decodeBinary,
  decodeHex,
  decodeHtml,
  decodeUrl,
  encodeBase64,
  encodeBinary,
  encodeHex,
  encodeHtml,
  encodeUrl,
} from './codecs';
import { inspectJwt, JwtInspectionResult } from './jwt-inspector';

export type TransformCategory = 'case' | 'codec' | 'jwt';
export type CodecType = 'base64' | 'url' | 'hex' | 'binary' | 'html';
export type CodecDirection = 'encode' | 'decode';

export interface TransformerInput {
  inputText: string;
  transformCategory?: TransformCategory;
  caseType?: CaseType;
  codecType?: CodecType;
  codecDirection?: CodecDirection;
}

export interface TransformerOutput {
  output: string;
  jwtDetails?: JwtInspectionResult;
  isValid: boolean;
  error?: string;
}

export const textTransformerStudio: MicrotoolDefinition<
  TransformerInput,
  TransformerOutput
> = {
  id: 'text-transformer-studio',
  name: 'Text Transformer & Decoder',
  category: 'text',
  description:
    'Convert text case styles, encode/decode Base64, URL, Hex, Binary, HTML entities, and inspect JWT tokens with zero network requests.',
  icon: 'bolt',
  tags: [
    'case',
    'base64',
    'jwt',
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
      defaultValue: 'hello_world_variable',
      placeholder: 'Enter text, encoded string, or JWT token...',
    },
    {
      id: 'transformCategory',
      label: 'Category',
      type: 'select',
      defaultValue: 'case',
      options: [
        { label: 'Case Converter', value: 'case' },
        { label: 'Encoder / Decoder', value: 'codec' },
        { label: 'JWT Token Inspector', value: 'jwt' },
      ],
    },
    {
      id: 'caseType',
      label: 'Case Style',
      type: 'select',
      defaultValue: 'camel',
      options: [
        { label: 'camelCase', value: 'camel' },
        { label: 'PascalCase', value: 'pascal' },
        { label: 'snake_case', value: 'snake' },
        { label: 'CONSTANT_CASE', value: 'constant' },
        { label: 'kebab-case', value: 'kebab' },
        { label: 'Title Case', value: 'title' },
        { label: 'Sentence case', value: 'sentence' },
        { label: 'dot.case', value: 'dot' },
      ],
    },
    {
      id: 'codecType',
      label: 'Codec Format',
      type: 'select',
      defaultValue: 'base64',
      options: [
        { label: 'Base64 (UTF-8)', value: 'base64' },
        { label: 'URL Component', value: 'url' },
        { label: 'Hexadecimal', value: 'hex' },
        { label: 'Binary Bits', value: 'binary' },
        { label: 'HTML Entities', value: 'html' },
      ],
    },
    {
      id: 'codecDirection',
      label: 'Direction',
      type: 'select',
      defaultValue: 'encode',
      options: [
        { label: 'Encode', value: 'encode' },
        { label: 'Decode', value: 'decode' },
      ],
    },
  ],
  outputs: [
    {
      id: 'output',
      label: 'Transformed Output',
      type: 'text',
    },
  ],
  execute: (inputs: TransformerInput): TransformerOutput => {
    const raw = inputs.inputText ?? '';
    const category = inputs.transformCategory ?? 'case';

    if (!raw) {
      return { output: '', isValid: true };
    }

    try {
      if (category === 'case') {
        const caseType = inputs.caseType ?? 'camel';
        return {
          output: transformCase(raw, caseType),
          isValid: true,
        };
      }

      if (category === 'codec') {
        const codecType = inputs.codecType ?? 'base64';
        const direction = inputs.codecDirection ?? 'encode';

        let output = '';
        if (codecType === 'base64') {
          output = direction === 'encode' ? encodeBase64(raw) : decodeBase64(raw);
        } else if (codecType === 'url') {
          output = direction === 'encode' ? encodeUrl(raw) : decodeUrl(raw);
        } else if (codecType === 'hex') {
          output = direction === 'encode' ? encodeHex(raw) : decodeHex(raw);
        } else if (codecType === 'binary') {
          output = direction === 'encode' ? encodeBinary(raw) : decodeBinary(raw);
        } else if (codecType === 'html') {
          output = direction === 'encode' ? encodeHtml(raw) : decodeHtml(raw);
        }

        return { output, isValid: true };
      }

      if (category === 'jwt') {
        const jwtResult = inspectJwt(raw);
        if (!jwtResult.isValid) {
          return {
            output: '',
            jwtDetails: jwtResult,
            isValid: false,
            error: jwtResult.error,
          };
        }
        return {
          output: JSON.stringify(
            {
              header: jwtResult.header,
              payload: jwtResult.payload,
              claimsSummary: jwtResult.claims,
              isExpired: jwtResult.isExpired,
            },
            null,
            2
          ),
          jwtDetails: jwtResult,
          isValid: true,
        };
      }

      return { output: raw, isValid: true };
    } catch (e) {
      return {
        output: '',
        isValid: false,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  },
};
