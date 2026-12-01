import type { MonacoLanguageContribution } from '@microtools/ui';

/**
 * TOML v1.0 / v1.1 Monarch syntax highlighter and language configuration.
 * Uses type-only `@microtools/ui` imports so `@microtools/tools` stays runtime-decoupled.
 */
export const tomlLanguageContribution: MonacoLanguageContribution = {
  id: 'toml',
  extensions: ['.toml'],
  aliases: ['TOML', 'toml'],
  mimetypes: ['application/toml'],
  configuration: {
    comments: {
      lineComment: '#',
    },
    brackets: [
      ['{', '}'],
      ['[', ']'],
    ],
    autoClosingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '"', close: '"' },
      { open: "'", close: "'" },
    ],
    surroundingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '"', close: '"' },
      { open: "'", close: "'" },
    ],
  },
  monarchLanguage: {
    defaultToken: '',
    tokenPostfix: '.toml',

    escapes: /\\(?:[btnfr"\\]|u[0-9A-Fa-f]{4}|U[0-9A-Fa-f]{8}|x[0-9A-Fa-f]{2})/,

    tokenizer: {
      root: [
        // Whitespace and comments
        [/[ \t\r\n]+/, 'white'],
        [/#.*$/, 'comment'],

        // Array of tables: [[table.name]]
        [/^\s*\[\[/, { token: 'delimiter.square', next: '@arrayTableHeader' }],

        // Table header: [table.name]
        [/^\s*\[/, { token: 'delimiter.square', next: '@tableHeader' }],

        // Key-value pair start: bare or quoted key followed by = or .
        [/[A-Za-z0-9_-]+(?=\s*[=.])/, 'key'],

        // Multiline strings
        [/"""/, { token: 'string.quote', next: '@multilineBasicString' }],
        [/'''/, { token: 'string.quote', next: '@multilineLiteralString' }],

        // Single-line strings (can also be quoted keys)
        [/"/, { token: 'string.quote', next: '@basicString' }],
        [/'/, { token: 'string.quote', next: '@literalString' }],

        // RFC 3339 Date-Times & Dates & Times
        [
          /\d{4}-\d{2}-\d{2}(?:[Tt ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:[Zz]|[+-]\d{2}:\d{2})?)?/,
          'number.date',
        ],
        [/\d{2}:\d{2}:\d{2}(?:\.\d+)?/, 'number.date'],

        // Booleans
        [/\b(?:true|false)\b/, 'keyword'],

        // Special floats
        [/[+-]?(?:inf|nan)\b/, 'number.float'],

        // Hex, octal, binary integers
        [/0x[0-9A-Fa-f](?:_?[0-9A-Fa-f])*/, 'number.hex'],
        [/0o[0-7](?:_?[0-7])*/, 'number.octal'],
        [/0b[01](?:_?[01])*/, 'number.binary'],

        // Floats & decimal integers
        [/[+-]?\d(?:_?\d)*(?:\.\d(?:_?\d)*)?(?:[eE][+-]?\d(?:_?\d)*)?/, 'number'],

        // Delimiters & operators
        [/[{}[\]]/, '@brackets'],
        [/[=.,]/, 'delimiter'],
      ],

      tableHeader: [
        [/[ \t]+/, 'white'],
        [/#.*$/, 'comment'],
        [/"([^"\\]|\\.)*"/, 'type.identifier'],
        [/'[^']*'/, 'type.identifier'],
        [/[A-Za-z0-9_-]+/, 'type.identifier'],
        [/\./, 'delimiter'],
        [/\]/, { token: 'delimiter.square', next: '@pop' }],
      ],

      arrayTableHeader: [
        [/[ \t]+/, 'white'],
        [/#.*$/, 'comment'],
        [/"([^"\\]|\\.)*"/, 'type.identifier'],
        [/'[^']*'/, 'type.identifier'],
        [/[A-Za-z0-9_-]+/, 'type.identifier'],
        [/\./, 'delimiter'],
        [/\]\]/, { token: 'delimiter.square', next: '@pop' }],
      ],

      basicString: [
        [/[^\\"]+/, 'string'],
        [/@escapes/, 'string.escape'],
        [/\\./, 'string.escape.invalid'],
        [/"/, { token: 'string.quote', next: '@pop' }],
      ],

      literalString: [
        [/[^']+/, 'string'],
        [/'/, { token: 'string.quote', next: '@pop' }],
      ],

      multilineBasicString: [
        [/[^\\"]+/, 'string'],
        [/@escapes/, 'string.escape'],
        [/\\(?:\r?\n)/, 'string.escape'],
        [/\\./, 'string.escape.invalid'],
        [/"""/, { token: 'string.quote', next: '@pop' }],
        [/"/, 'string'],
      ],

      multilineLiteralString: [
        [/[^']+/, 'string'],
        [/'''/, { token: 'string.quote', next: '@pop' }],
        [/'/, 'string'],
      ],
    },
  },
};
