import { FormatValidationResult } from '../format-extension.model';

function offsetToLineColumn(text: string, offset: number): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(offset, text.length));
  let line = 1;
  let lastNewline = -1;
  for (let i = 0; i < clamped; i++) {
    if (text[i] === '\n') {
      line++;
      lastNewline = i;
    }
  }
  return { line, column: clamped - lastNewline };
}

function extractLocation(
  err: unknown,
  text: string
): { line?: number; column?: number } {
  if (!err || typeof err !== 'object') {
    return {};
  }

  const record = err as Record<string, unknown>;

  if (typeof record['line'] === 'number') {
    return {
      line: record['line'],
      column:
        typeof record['column'] === 'number'
          ? record['column']
          : typeof record['col'] === 'number'
            ? record['col']
            : undefined,
    };
  }

  if (Array.isArray(record['linePos']) && record['linePos'].length > 0) {
    const first = record['linePos'][0] as { line?: unknown; col?: unknown };
    if (typeof first?.line === 'number') {
      return {
        line: first.line,
        column: typeof first.col === 'number' ? first.col : undefined,
      };
    }
  }

  const message = typeof record['message'] === 'string' ? record['message'] : '';
  const lineColMatch = /line\s+(\d+)\s+column\s+(\d+)/i.exec(message);
  if (lineColMatch) {
    return {
      line: Number(lineColMatch[1]),
      column: Number(lineColMatch[2]),
    };
  }

  const posMatch = /\bposition\s+(\d+)\b/i.exec(message);
  if (posMatch) {
    return offsetToLineColumn(text, Number(posMatch[1]));
  }

  return {};
}

/**
 * Wraps a synchronous format parser into a FormatValidationResult predicate
 * with best-effort 1-based `line` and `column` extraction.
 */
export function validateByParse(
  parse: (text: string) => unknown
): (text: string) => FormatValidationResult {
  return (text: string): FormatValidationResult => {
    try {
      parse(text);
      return { valid: true };
    } catch (e) {
      const error = e instanceof Error ? e.message : String(e);
      const { line, column } = extractLocation(e, text);
      return {
        valid: false,
        error,
        line,
        column,
      };
    }
  };
}
