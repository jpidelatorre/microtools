import { DataFormatExtension, FormatValidationResult } from '../format-extension.model';
import { validateByParse } from './validate-by-parse';

function parseJson(text: string): unknown {
  return JSON.parse(text);
}

const baseValidateJson = validateByParse(parseJson);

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

function locateJsonError(text: string): { line: number; column: number } {
  let i = 0;

  const skipWs = () => {
    while (
      i < text.length &&
      (text[i] === ' ' || text[i] === '\t' || text[i] === '\r' || text[i] === '\n')
    ) {
      i++;
    }
  };

  const fail = (): never => {
    throw i;
  };

  const parseString = () => {
    if (text[i] !== '"') fail();
    i++;
    while (i < text.length) {
      const ch = text[i];
      if (ch === '"') {
        i++;
        return;
      }
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === '\n' || ch === '\r') fail();
      i++;
    }
    fail();
  };

  const parseValue = (): void => {
    skipWs();
    if (i >= text.length) fail();
    const ch = text[i];
    if (ch === '"') return parseString();
    if (ch === '{') {
      i++;
      skipWs();
      if (text[i] === '}') {
        i++;
        return;
      }
      while (true) {
        skipWs();
        parseString();
        skipWs();
        if (text[i] !== ':') fail();
        i++;
        parseValue();
        skipWs();
        if (text[i] === '}') {
          i++;
          return;
        }
        if (text[i] !== ',') fail();
        i++;
      }
    }
    if (ch === '[') {
      i++;
      skipWs();
      if (text[i] === ']') {
        i++;
        return;
      }
      while (true) {
        parseValue();
        skipWs();
        if (text[i] === ']') {
          i++;
          return;
        }
        if (text[i] !== ',') fail();
        i++;
      }
    }
    if (text.startsWith('true', i)) {
      i += 4;
      return;
    }
    if (text.startsWith('false', i)) {
      i += 5;
      return;
    }
    if (text.startsWith('null', i)) {
      i += 4;
      return;
    }
    const numMatch = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(text.slice(i));
    if (numMatch) {
      i += numMatch[0].length;
      return;
    }
    fail();
  };

  try {
    parseValue();
    skipWs();
    if (i < text.length) {
      return offsetToLineColumn(text, i);
    }
  } catch (offset) {
    if (typeof offset === 'number') {
      return offsetToLineColumn(text, offset);
    }
  }
  return { line: 1, column: 1 };
}

function validateJson(text: string): FormatValidationResult {
  const result = baseValidateJson(text);
  if (result.valid || (result.line !== undefined && result.column !== undefined)) {
    return result;
  }
  const { line, column } = locateJsonError(text);
  return { ...result, line, column };
}

export const jsonFormatExtension: DataFormatExtension = {
  id: 'json',
  name: 'JSON',
  language: 'json',
  detectPriority: 20,
  parse: parseJson,
  format(data: unknown, indent = 2): string {
    return JSON.stringify(data, null, indent);
  },
  minify(data: unknown): string {
    return JSON.stringify(data);
  },
  validate: validateJson,
  detect(trimmed: string): boolean {
    if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
      return false;
    }
    try {
      JSON.parse(trimmed);
      return true;
    } catch {
      return false;
    }
  },
};
