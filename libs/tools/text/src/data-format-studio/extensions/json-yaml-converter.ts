import { DataConverterProvider, DataFormatRegistry } from '@microtools/plugin-sdk';
import YAML from 'yaml';

export const JsonToYamlConverter: DataConverterProvider = {
  fromFormat: 'json',
  toFormat: 'yaml',
  convert(content: string, indentSize: number = 2): { data: string; error?: string } {
    try {
      if (!content.trim()) return { data: '' };
      const parsed = JSON.parse(content);
      return { data: YAML.stringify(parsed, { indent: indentSize }) };
    } catch (err: any) {
      return { data: '', error: `JSON to YAML Conversion Error: ${err.message}` };
    }
  }
};

export const YamlToJsonConverter: DataConverterProvider = {
  fromFormat: 'yaml',
  toFormat: 'json',
  convert(content: string, indentSize: number = 2): { data: string; error?: string } {
    try {
      if (!content.trim()) return { data: '' };
      const parsed = YAML.parse(content);
      return { data: JSON.stringify(parsed, null, indentSize) };
    } catch (err: any) {
      return { data: '', error: `YAML to JSON Conversion Error: ${err.message}` };
    }
  }
};

DataFormatRegistry.registerConverter(JsonToYamlConverter);
DataFormatRegistry.registerConverter(YamlToJsonConverter);
