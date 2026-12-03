import {
  EnvironmentProviders,
  Injectable,
  InjectionToken,
  inject,
  makeEnvironmentProviders,
} from '@angular/core';

export interface LanguageFormatValidator {
  id: string;
  priority?: number;
  validate(text: string): boolean;
}

export const LANGUAGE_FORMAT_VALIDATORS = new InjectionToken<readonly LanguageFormatValidator[]>(
  'LANGUAGE_FORMAT_VALIDATORS',
);

/**
 * Registers one or more Stage-1 structured-data format validators for LanguageDetectionService.
 */
export function provideLanguageFormatValidators(
  ...validators: LanguageFormatValidator[]
): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: LANGUAGE_FORMAT_VALIDATORS, useValue: validators, multi: true },
  ]);
}

const MAX_INSPECT_CHARS = 12_288;
const CONFIDENCE_THRESHOLD = 4;

const HTML_PREFIX_REGEX =
  /^<!doctype\s+html\b|^<(?:html|head|body|div|span|p|a|script|style|section|header|footer|main|nav|ul|ol|li|table|form|input|button|h[1-6]|meta|link|title)\b[^>]*>/i;

const SHEBANG_MAP: ReadonlyArray<{ pattern: RegExp; language: string }> = [
  {
    pattern: /^#!\s*\/(?:usr\/bin\/env\s+(?:-S\s+)?|bin\/)(?:ba|z|da|a|k)?sh\b/,
    language: 'shell',
  },
  { pattern: /^#!\s*\/(?:usr\/bin\/env\s+|usr\/bin\/|bin\/)python[23]?\b/, language: 'python' },
  {
    pattern: /^#!\s*\/(?:usr\/bin\/env\s+|usr\/bin\/|bin\/)(?:node|deno|bun)\b/,
    language: 'javascript',
  },
  { pattern: /^#!\s*\/(?:usr\/bin\/env\s+|usr\/bin\/)ts-node\b/, language: 'typescript' },
  { pattern: /^#!\s*\/(?:usr\/bin\/env\s+|usr\/bin\/)ruby\b/, language: 'ruby' },
  { pattern: /^#!\s*\/(?:usr\/bin\/env\s+|usr\/bin\/)perl\b/, language: 'perl' },
  { pattern: /^#!\s*\/(?:usr\/bin\/env\s+|usr\/bin\/)php\b/, language: 'php' },
  { pattern: /^#!\s*\/(?:usr\/bin\/env\s+|usr\/bin\/)pwsh\b/, language: 'powershell' },
];

interface LanguageRule {
  id: string;
  patterns: ReadonlyArray<{ regex: RegExp; weight: number }>;
}

const HEURISTIC_RULES: readonly LanguageRule[] = [
  {
    id: 'typescript',
    patterns: [
      { regex: /\binterface\s+[A-Z]\w*(?:\s*<[^>]+>)?\s*(?:extends\s+[\w.,\s<>]+)?\{/, weight: 5 },
      { regex: /\btype\s+[A-Z]\w*(?:\s*<[^>]+>)?\s*=/, weight: 5 },
      { regex: /\benum\s+[A-Z]\w*\s*\{/, weight: 4 },
      {
        regex:
          /:\s*(?:string|number|boolean|unknown|never|void|any|readonly\s+\w+|Record<|Array<|Promise<)/,
        weight: 4,
      },
      { regex: /\b(?:readonly|implements|abstract|declare|namespace|keyof|infer)\b/, weight: 3 },
      { regex: /\bas\s+(?:const|string|number|boolean|unknown|[A-Z]\w*)\b/, weight: 3 },
      { regex: /\b(?:export|import)\s+(?:type\s+)?\{[^}]+\}\s+from\s+['"]/, weight: 3 },
      { regex: /\b(?:const|let|function|async\s+function)\s+\w+/, weight: 1 },
    ],
  },
  {
    id: 'javascript',
    patterns: [
      {
        regex: /\b(?:const|let|var)\s+\w+\s*=\s*(?:async\s+)?(?:\([^)]*\)|[a-zA-Z_$]\w*)\s*=>/,
        weight: 4,
      },
      { regex: /\b(?:module\.exports|require\s*\(\s*['"][^'"]+['"]\s*\))/, weight: 5 },
      { regex: /\bexport\s+(?:default\s+)?(?:function|class|const|let)\b/, weight: 3 },
      { regex: /\bimport\s+(?:[\w*{}\s,]+\s+from\s+)?['"][^'"]+['"]/, weight: 3 },
      { regex: /\bfunction\s+\w+\s*\([^)]*\)\s*\{/, weight: 3 },
      { regex: /\bconsole\.(?:log|warn|error|info)\s*\(/, weight: 3 },
      {
        regex: /\b(?:document|window)\.(?:querySelector|getElementById|addEventListener)\b/,
        weight: 4,
      },
      { regex: /===|!==|\?\?|\?\./, weight: 2 },
    ],
  },
  {
    id: 'python',
    patterns: [
      { regex: /^\s*def\s+\w+\s*\([^)]*\)\s*(?:->\s*[\w\[\], |]+)?:/m, weight: 5 },
      { regex: /^\s*class\s+\w+(?:\([^)]*\))?:/m, weight: 4 },
      {
        regex: /^\s*(?:from\s+[\w.]+\s+import\s+|import\s+[\w.]+(?:\s+as\s+\w+)?)\s*$/m,
        weight: 4,
      },
      { regex: /\bif\s+__name__\s*==\s*['"]__main__['"]\s*:/, weight: 6 },
      {
        regex: /^\s*(?:elif\s+.+:|except(?:\s+\w+)?(?:\s+as\s+\w+)?:|with\s+.+\s+as\s+\w+:)/m,
        weight: 4,
      },
      { regex: /\b(?:None|True|False|self\.\w+|print\s*\()/, weight: 2 },
    ],
  },
  {
    id: 'rust',
    patterns: [
      { regex: /\bfn\s+\w+(?:<[^>]+>)?\s*\([^)]*\)(?:\s*->\s*[\w:<>&\[\]()]+)?\s*\{/, weight: 5 },
      { regex: /\blet\s+mut\s+\w+/, weight: 5 },
      { regex: /\b(?:impl|trait|pub\s+(?:fn|struct|enum|mod)|use\s+[\w:]+::)/, weight: 5 },
      { regex: /\b(?:match\s+\w+\s*\{|println!\s*\(|vec!\s*\[)/, weight: 5 },
      { regex: /\b(?:Option<|Result<|Some\(|None\b|Ok\(|Err\()/, weight: 3 },
    ],
  },
  {
    id: 'go',
    patterns: [
      { regex: /^\s*package\s+[a-z_]\w*\s*$/m, weight: 6 },
      { regex: /\bfunc\s+(?:\([^)]+\)\s*)?\w+\s*\([^)]*\)/, weight: 5 },
      { regex: /\b:=\b/, weight: 3 },
      { regex: /\b(?:go\s+func|defer\s+\w+|chan\s+\w+|fmt\.Print(?:ln|f)?\()/, weight: 5 },
      { regex: /^\s*import\s+(?:\([\s\S]*?\)|"[^"]+")/m, weight: 4 },
    ],
  },
  {
    id: 'java',
    patterns: [
      { regex: /\bpublic\s+(?:static\s+)?(?:class|interface|enum|record)\s+\w+/, weight: 5 },
      { regex: /\bpublic\s+static\s+void\s+main\s*\(\s*String/, weight: 6 },
      { regex: /\bSystem\.out\.print(?:ln)?\s*\(/, weight: 5 },
      { regex: /^\s*(?:package|import)\s+[\w.]+(?:\.\*)?;/m, weight: 4 },
      { regex: /@(?:Override|SuppressWarnings|Deprecated)\b/, weight: 4 },
    ],
  },
  {
    id: 'csharp',
    patterns: [
      { regex: /^\s*using\s+System(?:\.[\w.]+)?;/m, weight: 6 },
      { regex: /\bnamespace\s+[\w.]+\s*(?:\{|;)/, weight: 5 },
      { regex: /\bConsole\.Write(?:Line)?\s*\(/, weight: 5 },
      {
        regex:
          /\b(?:public|private|internal|protected)\s+(?:static\s+|async\s+)?(?:class|record|struct|Task<|void)\b/,
        weight: 4,
      },
      { regex: /\{\s*get;\s*(?:set;|init;)?\s*\}/, weight: 5 },
    ],
  },
  {
    id: 'cpp',
    patterns: [
      { regex: /^\s*#include\s*[<"][\w./+-]+[>"]/m, weight: 6 },
      { regex: /\bstd::(?:cout|cin|string|vector|map|unique_ptr|shared_ptr)\b/, weight: 5 },
      { regex: /\busing\s+namespace\s+\w+;/, weight: 5 },
      { regex: /\b(?:int\s+main\s*\(|nullptr\b|template\s*<)/, weight: 4 },
    ],
  },
  {
    id: 'scss',
    patterns: [
      { regex: /^\s*\$[\w-]+\s*:/m, weight: 5 },
      { regex: /@(?:mixin|include|extend|use|forward)\b/, weight: 6 },
      { regex: /&(?:::?[\w-]+|__[\w-]+|--[\w-]+)\s*\{/, weight: 4 },
    ],
  },
  {
    id: 'less',
    patterns: [
      { regex: /^\s*@[\w-]+\s*:\s*[^;]+;/m, weight: 5 },
      { regex: /\.(?:[\w-]+)\s*\([^)]*\)\s*\{/, weight: 4 },
    ],
  },
  {
    id: 'css',
    patterns: [
      { regex: /(?:^|\n)\s*(?:[.#]?[a-zA-Z][\w-]*|:[a-z-]+|\*)\s*\{[^}]*:\s*[^;]+;/, weight: 4 },
      { regex: /@(?:media|keyframes|import|supports|layer)\b/, weight: 4 },
      {
        regex:
          /\b(?:display|flex-direction|justify-content|align-items|background-color|font-size|margin|padding|border-radius)\s*:/,
        weight: 3,
      },
      { regex: /\bvar\(--[\w-]+\)/, weight: 3 },
    ],
  },
  {
    id: 'sql',
    patterns: [
      { regex: /\bSELECT\b[\s\S]+\bFROM\b/i, weight: 5 },
      {
        regex:
          /\b(?:INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|CREATE\s+(?:TABLE|INDEX|VIEW)|ALTER\s+TABLE|DROP\s+TABLE)\b/i,
        weight: 6,
      },
      { regex: /\b(?:INNER|LEFT|RIGHT|FULL)\s+JOIN\b/i, weight: 4 },
      { regex: /\b(?:GROUP\s+BY|ORDER\s+BY|HAVING|PRIMARY\s+KEY|FOREIGN\s+KEY)\b/i, weight: 3 },
    ],
  },
  {
    id: 'shell',
    patterns: [
      { regex: /^\s*(?:export\s+\w+=|alias\s+\w+=|source\s+|set\s+-[euxo]+)/m, weight: 4 },
      { regex: /\bif\s+\[\[?\s+[\s\S]+?\s+\]\]?;\s*then\b/, weight: 6 },
      { regex: /^\s*(?:fi|done|esac)\s*$/m, weight: 5 },
      { regex: /\$\{\w+(?::[-=?+][^}]*)?\}|\$\([^)]+\)/, weight: 3 },
      { regex: /\becho\s+["'$]/, weight: 2 },
    ],
  },
  {
    id: 'powershell',
    patterns: [
      { regex: /\b(?:Get|Set|New|Remove|Invoke|Write|Select|Where|ForEach)-[A-Z]\w+\b/, weight: 6 },
      { regex: /\$(?:env:\w+|PSVersionTable|true|false|null)\b/i, weight: 4 },
      { regex: /\bparam\s*\(\s*\[Parameter/i, weight: 5 },
    ],
  },
  {
    id: 'dockerfile',
    patterns: [
      { regex: /^\s*FROM\s+[\w./:-]+(?:\s+AS\s+\w+)?\s*$/im, weight: 6 },
      { regex: /^\s*(?:RUN|CMD|ENTRYPOINT|WORKDIR|COPY|ADD|ENV|EXPOSE|ARG)\s+/m, weight: 3 },
    ],
  },
  {
    id: 'markdown',
    patterns: [
      { regex: /^#{1,6}\s+\S+/m, weight: 3 },
      { regex: /^```[\w-]*\s*$/m, weight: 4 },
      { regex: /\[[^\]]+\]\(https?:\/\/[^)]+\)/, weight: 4 },
      { regex: /^\s*[-*]\s+\[[ xX]\]\s+/m, weight: 4 },
      { regex: /^\s*>\s+\S+/m, weight: 2 },
    ],
  },
  {
    id: 'graphql',
    patterns: [
      { regex: /\b(?:query|mutation|subscription|fragment)\s+\w*(?:\([^)]*\))?\s*\{/, weight: 5 },
      {
        regex: /\btype\s+(?:Query|Mutation|Subscription|\w+)\s*(?:implements\s+\w+\s*)?\{/,
        weight: 5,
      },
      { regex: /\b(?:input|scalar|directive|schema)\s+\w+/, weight: 4 },
    ],
  },
  {
    id: 'php',
    patterns: [
      { regex: /<\?php\b/, weight: 8 },
      { regex: /\$\w+\s*=\s*[^;]+;/, weight: 2 },
      { regex: /\$\w+->\w+/, weight: 4 },
    ],
  },
  {
    id: 'ruby',
    patterns: [
      { regex: /^\s*def\s+\w+(?:\([^)]*\))?\s*$/m, weight: 4 },
      { regex: /^\s*(?:require|require_relative)\s+['"][^'"]+['"]\s*$/m, weight: 5 },
      { regex: /\bdo\s*\|\w+(?:\s*,\s*\w+)*\|/, weight: 5 },
      { regex: /^\s*end\s*$/m, weight: 2 },
    ],
  },
  {
    id: 'ini',
    patterns: [
      { regex: /^\s*\[[A-Za-z0-9_.-]+\]\s*$/m, weight: 3 },
      { regex: /^\s*[A-Za-z0-9_.-]+\s*=\s*[^=\n]+$/m, weight: 2 },
    ],
  },
];

@Injectable({
  providedIn: 'root',
})
export class LanguageDetectionService {
  private readonly rawValidators = inject(LANGUAGE_FORMAT_VALIDATORS, { optional: true }) as
    readonly (LanguageFormatValidator | readonly LanguageFormatValidator[])[] | null;

  private readonly validators: readonly LanguageFormatValidator[] = this.resolveValidators();

  /**
   * Detects the canonical Monaco language ID for `text`, returning `'plaintext'`
   * for empty, whitespace-only, or low-confidence inputs.
   */
  detect(text: string): string {
    if (!text) return 'plaintext';

    const fullTrimmed = text.trim();
    if (!fullTrimmed) return 'plaintext';

    const prefix =
      fullTrimmed.length > MAX_INSPECT_CHARS
        ? fullTrimmed.slice(0, MAX_INSPECT_CHARS)
        : fullTrimmed;

    // Stage 1: Deterministic structured-data & markup checks
    if (HTML_PREFIX_REGEX.test(prefix)) {
      return 'html';
    }

    if (fullTrimmed.startsWith('{') || fullTrimmed.startsWith('[')) {
      try {
        JSON.parse(fullTrimmed);
        return 'json';
      } catch {
        // Not valid JSON; continue to remaining validators and heuristics
      }
    }

    for (const validator of this.validators) {
      try {
        if (validator.validate(fullTrimmed)) {
          return validator.id;
        }
      } catch {
        // Ignore validator errors and continue pipeline
      }
    }

    // Stage 2: Shebang + lightweight heuristic scorer (bounded to prefix)
    const firstLine = prefix.split(/\r?\n/, 1)[0] ?? '';
    if (firstLine.startsWith('#!')) {
      for (const entry of SHEBANG_MAP) {
        if (entry.pattern.test(firstLine)) {
          return entry.language;
        }
      }
    }

    let bestLang = 'plaintext';
    let bestScore = 0;

    for (const rule of HEURISTIC_RULES) {
      let score = 0;
      for (const { regex, weight } of rule.patterns) {
        if (regex.test(prefix)) {
          score += weight;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestLang = rule.id;
      }
    }

    return bestScore >= CONFIDENCE_THRESHOLD ? bestLang : 'plaintext';
  }

  private resolveValidators(): readonly LanguageFormatValidator[] {
    if (!this.rawValidators) return [];
    const flattened: LanguageFormatValidator[] = [];
    for (const entry of this.rawValidators) {
      if (Array.isArray(entry)) {
        flattened.push(...entry);
      } else {
        flattened.push(entry as LanguageFormatValidator);
      }
    }
    return flattened.sort((a, b) => (a.priority ?? 100) - (b.priority ?? 100));
  }
}
