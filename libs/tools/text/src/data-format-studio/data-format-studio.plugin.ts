import { MicrotoolDefinition, DataFormatRegistry } from '@microtools/plugin-sdk';
import './extensions/json-format-provider.js';
import './extensions/yaml-format-provider.js';
import './extensions/json-yaml-converter.js';

export interface DataFormatInputs {
  inputData: string;
  inputFormat: 'json' | 'yaml';
  outputFormat: 'json' | 'yaml';
  indentSize: number;
  mode: 'format' | 'minify' | 'convert';
}

export interface DataFormatOutputs {
  outputData: string;
  error?: string;
  isValid: boolean;
}

export class DataFormatStudioPlugin implements MicrotoolDefinition<DataFormatInputs, DataFormatOutputs> {
  id = 'text-data-studio';
  name = 'Data Format Studio';
  category = 'text' as const;
  description = 'Format, minify, validate, and convert structured data across JSON and YAML formats';
  icon = 'code-brackets';
  tags = ['json', 'yaml', 'formatter', 'minifier', 'converter', 'validator'];

  defaultSettings = {
    indentSize: 2,
    inputFormat: 'json',
    outputFormat: 'json'
  };

  inputs = [
    {
      id: 'inputData',
      label: 'Input Data',
      type: 'code' as const,
      defaultValue: '{\n  "name": "Microtools",\n  "version": "0.1.0",\n  "features": ["Offline", "PWA", "Signals"]\n}',
      language: 'json'
    },
    {
      id: 'inputFormat',
      label: 'Input Format',
      type: 'select' as const,
      defaultValue: 'json',
      options: [
        { label: 'JSON', value: 'json' },
        { label: 'YAML', value: 'yaml' }
      ]
    },
    {
      id: 'outputFormat',
      label: 'Output Format',
      type: 'select' as const,
      defaultValue: 'json',
      options: [
        { label: 'JSON', value: 'json' },
        { label: 'YAML', value: 'yaml' }
      ]
    },
    {
      id: 'indentSize',
      label: 'Indent Size',
      type: 'number' as const,
      defaultValue: 2
    }
  ];

  outputs = [
    {
      id: 'outputData',
      label: 'Output Result',
      type: 'code' as const,
      language: 'json'
    }
  ];

  execute(inputs: DataFormatInputs): DataFormatOutputs {
    const { inputData, inputFormat, outputFormat, indentSize, mode } = inputs;
    if (!inputData || !inputData.trim()) {
      return { outputData: '', isValid: true };
    }

    const provider = DataFormatRegistry.getProvider(inputFormat);
    if (!provider) {
      return { outputData: '', error: `Unsupported input format: ${inputFormat}`, isValid: false };
    }

    // Validation check
    const validation = provider.validate(inputData);
    if (!validation.valid) {
      return { outputData: inputData, error: validation.error, isValid: false };
    }

    // Cross-Format Conversion
    if (inputFormat !== outputFormat || mode === 'convert') {
      const converter = DataFormatRegistry.getConverter(inputFormat, outputFormat);
      if (converter) {
        const result = converter.convert(inputData, indentSize);
        return {
          outputData: result.data,
          error: result.error,
          isValid: !result.error
        };
      }
    }

    // Minify Mode
    if (mode === 'minify') {
      const minified = provider.minify(inputData);
      return {
        outputData: minified.data,
        error: minified.error,
        isValid: !minified.error
      };
    }

    // Standard Format Mode
    const formatted = provider.format(inputData, indentSize);
    return {
      outputData: formatted.data,
      error: formatted.error,
      isValid: !formatted.error
    };
  }
}
