import {
  EnvironmentProviders,
  Injectable,
  InjectionToken,
  inject,
  makeEnvironmentProviders,
} from '@angular/core';
import type * as MonacoType from 'monaco-editor';
import { ensureMonacoPolyfills } from './monaco-polyfill';

export type MonacoWorkerFactory = (moduleId: string, label: string) => Worker;

export interface MonacoConfig {
  getWorker: MonacoWorkerFactory;
}

export interface MonacoLanguageContribution {
  id: string;
  extensions?: string[];
  aliases?: string[];
  mimetypes?: string[];
  monarchLanguage:
    | MonacoType.languages.IMonarchLanguage
    | (() => Promise<MonacoType.languages.IMonarchLanguage>);
  configuration?: MonacoType.languages.LanguageConfiguration;
}

export const MONACO_CONFIG = new InjectionToken<MonacoConfig>('MONACO_CONFIG');

export const MONACO_LANGUAGE_CONTRIBUTIONS = new InjectionToken<
  readonly MonacoLanguageContribution[]
>('MONACO_LANGUAGE_CONTRIBUTIONS');

/**
 * Configures Monaco Editor Web Worker loading for the application.
 */
export function provideMonaco(config: MonacoConfig): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: MONACO_CONFIG, useValue: config }]);
}

/**
 * Registers one or more custom or override Monarch language contributions with MonacoLoaderService.
 */
export function provideMonacoLanguages(
  ...contributions: MonacoLanguageContribution[]
): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: MONACO_LANGUAGE_CONTRIBUTIONS, useValue: contributions, multi: true },
  ]);
}

function createNoopWorker(): Worker {
  const blob = new Blob(['self.onmessage = function () {};'], {
    type: 'application/javascript',
  });
  return new Worker(URL.createObjectURL(blob));
}

/**
 * Injectable service that owns lazy Monaco loading, Web Worker environment wiring,
 * TS/JS diagnostic suppression, and idempotent Monarch language registration.
 */
@Injectable({
  providedIn: 'root',
})
export class MonacoLoaderService {
  private readonly config = inject(MONACO_CONFIG, { optional: true });
  private readonly rawContributions = inject(MONACO_LANGUAGE_CONTRIBUTIONS, {
    optional: true,
  }) as readonly (MonacoLanguageContribution | readonly MonacoLanguageContribution[])[] | null;

  private monacoPromise: Promise<typeof MonacoType> | null = null;
  private readonly registeredLanguages = new Set<string>();
  private fontListenersAttached = false;

  /**
   * Returns all custom or override language contributions registered via `provideMonacoLanguages`.
   */
  getLanguageContributions(): MonacoLanguageContribution[] {
    if (!this.rawContributions) {
      return [];
    }
    const contributions: MonacoLanguageContribution[] = [];
    for (const entry of this.rawContributions) {
      if (Array.isArray(entry)) {
        contributions.push(...entry);
      } else {
        contributions.push(entry as MonacoLanguageContribution);
      }
    }
    return contributions;
  }

  async loadMonaco(): Promise<typeof MonacoType> {
    ensureMonacoPolyfills();
    if (!this.monacoPromise) {
      this.monacoPromise = (async () => {
        this.configureEnvironment();
        const monaco = await import('monaco-editor');
        this.disableTypeScriptWorkerDiagnostics(monaco);
        this.registerAllLanguages(monaco);
        this.attachFontRemeasureListeners(monaco);
        return monaco;
      })();
    }
    return this.monacoPromise;
  }

  /**
   * Ensures Monaco remeasures font metrics once the requested font family finishes loading.
   */
  remeasureWhenFontLoaded(
    monaco: typeof MonacoType,
    fontSize: number,
    fontFamily: string
  ): void {
    if (typeof document === 'undefined' || !document.fonts?.load) {
      return;
    }
    void document.fonts
      .load(`${fontSize}px ${fontFamily}`)
      .then(() => {
        monaco.editor?.remeasureFonts?.();
      })
      .catch(() => {});
  }

  private attachFontRemeasureListeners(monaco: typeof MonacoType): void {
    if (this.fontListenersAttached || typeof document === 'undefined' || !document.fonts) {
      return;
    }
    this.fontListenersAttached = true;

    void document.fonts.ready.then(() => {
      monaco.editor?.remeasureFonts?.();
    });

    document.fonts.addEventListener?.('loadingdone', () => {
      monaco.editor?.remeasureFonts?.();
    });
  }

  private configureEnvironment(): void {
    if (typeof window === 'undefined') {
      return;
    }

    const win = window as unknown as {
      MonacoEnvironment?: { getWorker?: MonacoWorkerFactory };
    };

    if (this.config?.getWorker) {
      win.MonacoEnvironment = {
        getWorker: this.config.getWorker,
      };
      return;
    }

    if (!win.MonacoEnvironment) {
      console.warn(
        'MonacoLoaderService: provideMonaco({ getWorker }) was not configured; falling back to a no-op worker.'
      );
      win.MonacoEnvironment = {
        getWorker: () => createNoopWorker(),
      };
    }
  }

  private disableTypeScriptWorkerDiagnostics(monaco: typeof MonacoType): void {
    const tsApi = (
      monaco as unknown as {
        typescript?: {
          typescriptDefaults?: {
            setDiagnosticsOptions?: (opts: Record<string, boolean>) => void;
            setModeConfiguration?: (opts: Record<string, boolean>) => void;
          };
          javascriptDefaults?: {
            setDiagnosticsOptions?: (opts: Record<string, boolean>) => void;
            setModeConfiguration?: (opts: Record<string, boolean>) => void;
          };
        };
      }
    ).typescript;

    const disabledOptions = {
      noSemanticValidation: true,
      noSyntaxValidation: true,
      noSuggestionDiagnostics: true,
    };

    const disabledModeConfig = {
      completionItems: false,
      hovers: false,
      documentSymbols: false,
      definitions: false,
      references: false,
      documentHighlights: false,
      rename: false,
      diagnostics: false,
      documentRangeFormattingEdits: false,
      signatureHelp: false,
      onTypeFormattingEdits: false,
      codeActions: false,
      inlayHints: false,
    };

    tsApi?.typescriptDefaults?.setDiagnosticsOptions?.(disabledOptions);
    tsApi?.javascriptDefaults?.setDiagnosticsOptions?.(disabledOptions);
    tsApi?.typescriptDefaults?.setModeConfiguration?.(disabledModeConfig);
    tsApi?.javascriptDefaults?.setModeConfiguration?.(disabledModeConfig);
  }

  private registerAllLanguages(monaco: typeof MonacoType): void {
    if (!this.rawContributions) {
      return;
    }

    const contributions: MonacoLanguageContribution[] = [];
    for (const entry of this.rawContributions) {
      if (Array.isArray(entry)) {
        contributions.push(...entry);
      } else {
        contributions.push(entry as MonacoLanguageContribution);
      }
    }

    const existingIds = new Set(monaco.languages.getLanguages().map((lang) => lang.id));

    for (const contrib of contributions) {
      if (this.registeredLanguages.has(contrib.id)) {
        continue;
      }
      this.registeredLanguages.add(contrib.id);

      if (!existingIds.has(contrib.id)) {
        monaco.languages.register({
          id: contrib.id,
          extensions: contrib.extensions,
          aliases: contrib.aliases,
          mimetypes: contrib.mimetypes,
        });
        existingIds.add(contrib.id);
      }

      if (typeof contrib.monarchLanguage === 'function') {
        const loadGrammar = contrib.monarchLanguage;
        monaco.languages.onLanguage(contrib.id, async () => {
          const grammar = await loadGrammar();
          monaco.languages.setMonarchTokensProvider(contrib.id, grammar);
        });
      } else {
        monaco.languages.setMonarchTokensProvider(contrib.id, contrib.monarchLanguage);
      }

      if (contrib.configuration) {
        monaco.languages.setLanguageConfiguration(contrib.id, contrib.configuration);
      }
    }
  }
}
