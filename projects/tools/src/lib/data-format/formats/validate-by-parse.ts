import { FormatValidationResult } from '../format-extension.model';

/**
 * Wraps a synchronous format parser into a FormatValidationResult predicate.
 */
export function validateByParse(
  parse: (text: string) => unknown
): (text: string) => FormatValidationResult {
  return (text: string): FormatValidationResult => {
    try {
      parse(text);
      return { valid: true };
    } catch (e) {
      return {
        valid: false,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  };
}
