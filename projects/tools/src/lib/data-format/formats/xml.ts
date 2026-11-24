import { XMLBuilder, XMLParser, XMLValidator } from 'fast-xml-parser';
import { DataFormatExtension, FormatValidationResult } from '../format-extension.model';

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
});

function wrapXmlRoot(data: unknown): unknown {
  return typeof data === 'object' && data !== null && !Array.isArray(data) && Object.keys(data).length === 1
    ? data
    : { root: data };
}

export const xmlFormatExtension: DataFormatExtension = {
  id: 'xml',
  name: 'XML',
  language: 'xml',
  detectPriority: 10,
  parse(text: string): unknown {
    const validation = XMLValidator.validate(text);
    if (validation !== true) {
      throw new Error(
        typeof validation === 'object' ? validation.err.msg : 'Invalid XML syntax'
      );
    }
    return xmlParser.parse(text);
  },
  format(data: unknown, indent = 2): string {
    const builder = new XMLBuilder({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      format: true,
      indentBy: ' '.repeat(indent),
    });
    return builder.build(wrapXmlRoot(data));
  },
  minify(data: unknown): string {
    const builder = new XMLBuilder({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      format: false,
    });
    return builder.build(wrapXmlRoot(data));
  },
  validate(text: string): FormatValidationResult {
    const validation = XMLValidator.validate(text);
    if (validation === true) {
      return { valid: true };
    }
    return {
      valid: false,
      error: typeof validation === 'object' ? validation.err.msg : 'Invalid XML syntax',
      line: typeof validation === 'object' ? validation.err.line : undefined,
      column: typeof validation === 'object' ? validation.err.col : undefined,
    };
  },
  detect(trimmed: string): boolean {
    return trimmed.startsWith('<') && XMLValidator.validate(trimmed) === true;
  },
};
