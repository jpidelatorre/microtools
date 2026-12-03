import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  MonacoLoaderService,
  MonacoLanguageContribution,
  provideMonaco,
  provideMonacoLanguages,
} from './monaco-loader';

const mockLanguagesRegister = vi.fn();
const mockSetMonarchTokensProvider = vi.fn();
const mockSetLanguageConfiguration = vi.fn();
const mockOnLanguage = vi.fn();
const mockGetLanguages = vi.fn(() => [{ id: 'typescript' }, { id: 'json' }]);
const mockTsSetDiagnosticsOptions = vi.fn();
const mockJsSetDiagnosticsOptions = vi.fn();
const mockRemeasureFonts = vi.fn();

vi.mock('monaco-editor', () => ({
  editor: {
    remeasureFonts: mockRemeasureFonts,
  },
  languages: {
    register: mockLanguagesRegister,
    setMonarchTokensProvider: mockSetMonarchTokensProvider,
    setLanguageConfiguration: mockSetLanguageConfiguration,
    onLanguage: mockOnLanguage,
    getLanguages: mockGetLanguages,
  },
  typescript: {
    typescriptDefaults: {
      setDiagnosticsOptions: mockTsSetDiagnosticsOptions,
    },
    javascriptDefaults: {
      setDiagnosticsOptions: mockJsSetDiagnosticsOptions,
    },
  },
}));

describe('MonacoLoaderService', () => {
  const originalMonacoEnv = (window as unknown as { MonacoEnvironment?: unknown })
    .MonacoEnvironment;
  const originalWorker = globalThis.Worker;
  const originalCreateObjectURL = URL.createObjectURL;

  beforeEach(() => {
    vi.clearAllMocks();
    delete (window as unknown as { MonacoEnvironment?: unknown }).MonacoEnvironment;
    URL.createObjectURL = vi.fn(() => 'blob:mock-noop');
    globalThis.Worker = vi.fn().mockImplementation(function (this: unknown) {
      return { postMessage: vi.fn(), terminate: vi.fn() };
    }) as unknown as typeof Worker;
  });

  afterEach(() => {
    if (originalMonacoEnv !== undefined) {
      (window as unknown as { MonacoEnvironment?: unknown }).MonacoEnvironment = originalMonacoEnv;
    } else {
      delete (window as unknown as { MonacoEnvironment?: unknown }).MonacoEnvironment;
    }
    globalThis.Worker = originalWorker;
    URL.createObjectURL = originalCreateObjectURL;
  });

  it('should warn and fall back to a no-op worker when provideMonaco is omitted', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    TestBed.configureTestingModule({
      providers: [MonacoLoaderService],
    });

    const loader = TestBed.inject(MonacoLoaderService);
    await loader.loadMonaco();

    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('provideMonaco'));
    const env = (
      window as unknown as {
        MonacoEnvironment: { getWorker: (id: string, label: string) => unknown };
      }
    ).MonacoEnvironment;
    expect(env).toBeDefined();
    const worker = env.getWorker('', 'json');
    expect(worker).toBeDefined();
    expect(globalThis.Worker).toHaveBeenCalledWith('blob:mock-noop');

    warnSpy.mockRestore();
  });

  it('should configure MonacoEnvironment.getWorker via provideMonaco and disable TS/JS worker diagnostics', async () => {
    const customWorker = { postMessage: vi.fn() } as unknown as Worker;
    const getWorker = vi.fn(() => customWorker);

    TestBed.configureTestingModule({
      providers: [MonacoLoaderService, provideMonaco({ getWorker })],
    });

    const loader = TestBed.inject(MonacoLoaderService);
    const monaco = await loader.loadMonaco();
    // Second call should return cached promise without re-running setup
    const monaco2 = await loader.loadMonaco();
    expect(monaco2).toBe(monaco);

    const env = (
      window as unknown as {
        MonacoEnvironment: { getWorker: (id: string, label: string) => unknown };
      }
    ).MonacoEnvironment;
    expect(env.getWorker('mod', 'json')).toBe(customWorker);
    expect(getWorker).toHaveBeenCalledWith('mod', 'json');

    expect(mockTsSetDiagnosticsOptions).toHaveBeenCalledWith({
      noSemanticValidation: true,
      noSyntaxValidation: true,
      noSuggestionDiagnostics: true,
    });
    expect(mockJsSetDiagnosticsOptions).toHaveBeenCalledWith({
      noSemanticValidation: true,
      noSyntaxValidation: true,
      noSuggestionDiagnostics: true,
    });
  });

  it('should register eager and lazy custom languages and skip duplicate register() for built-in IDs', async () => {
    const eagerGrammar = { tokenizer: { root: [[/a/, 'keyword']] } };
    const lazyGrammar = { tokenizer: { root: [[/b/, 'string']] } };
    const overrideGrammar = { tokenizer: { root: [[/c/, 'type']] } };
    const tomlConfig = { comments: { lineComment: '#' } };

    const eagerContrib: MonacoLanguageContribution = {
      id: 'toml',
      extensions: ['.toml'],
      aliases: ['TOML'],
      mimetypes: ['application/toml'],
      monarchLanguage: eagerGrammar as never,
      configuration: tomlConfig,
    };

    let onLanguageCallback: (() => Promise<void>) | undefined;
    mockOnLanguage.mockImplementation((_id: string, cb: () => Promise<void>) => {
      onLanguageCallback = cb;
    });

    const lazyContrib: MonacoLanguageContribution = {
      id: 'custom-lazy',
      monarchLanguage: async () => lazyGrammar as never,
    };

    const builtInOverrideContrib: MonacoLanguageContribution = {
      id: 'typescript',
      monarchLanguage: overrideGrammar as never,
    };

    TestBed.configureTestingModule({
      providers: [
        MonacoLoaderService,
        provideMonaco({ getWorker: () => ({}) as Worker }),
        provideMonacoLanguages(eagerContrib),
        provideMonacoLanguages(lazyContrib, builtInOverrideContrib),
      ],
    });

    const loader = TestBed.inject(MonacoLoaderService);
    await loader.loadMonaco();

    // Eager new language
    expect(mockLanguagesRegister).toHaveBeenCalledWith({
      id: 'toml',
      extensions: ['.toml'],
      aliases: ['TOML'],
      mimetypes: ['application/toml'],
    });
    expect(mockSetMonarchTokensProvider).toHaveBeenCalledWith('toml', eagerGrammar);
    expect(mockSetLanguageConfiguration).toHaveBeenCalledWith('toml', tomlConfig);

    // Lazy new language
    expect(mockLanguagesRegister).toHaveBeenCalledWith({
      id: 'custom-lazy',
      extensions: undefined,
      aliases: undefined,
      mimetypes: undefined,
    });
    expect(mockOnLanguage).toHaveBeenCalledWith('custom-lazy', expect.any(Function));
    expect(mockSetMonarchTokensProvider).not.toHaveBeenCalledWith('custom-lazy', lazyGrammar);

    await onLanguageCallback?.();
    expect(mockSetMonarchTokensProvider).toHaveBeenCalledWith('custom-lazy', lazyGrammar);

    // Built-in override skips languages.register('typescript')
    expect(mockLanguagesRegister).not.toHaveBeenCalledWith(
      expect.objectContaining({ id: 'typescript' }),
    );
    expect(mockSetMonarchTokensProvider).toHaveBeenCalledWith('typescript', overrideGrammar);

    // Exposes registered language contributions for UI selectors
    const contributions = loader.getLanguageContributions();
    expect(contributions.map((c) => c.id)).toEqual(['toml', 'custom-lazy', 'typescript']);
  });

  it('should remeasure Monaco fonts when document.fonts becomes ready, on loadingdone, and via remeasureWhenFontLoaded', async () => {
    const listeners = new Map<string, () => void>();
    const loadSpy = vi.fn(() => Promise.resolve([]));
    const originalFonts = (document as unknown as { fonts?: unknown }).fonts;

    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: {
        ready: Promise.resolve(),
        load: loadSpy,
        addEventListener: (event: string, cb: () => void) => listeners.set(event, cb),
      },
    });

    try {
      TestBed.configureTestingModule({
        providers: [MonacoLoaderService, provideMonaco({ getWorker: () => ({}) as Worker })],
      });

      const loader = TestBed.inject(MonacoLoaderService);
      const monaco = await loader.loadMonaco();
      await Promise.resolve();

      expect(mockRemeasureFonts).toHaveBeenCalledTimes(1);

      listeners.get('loadingdone')?.();
      expect(mockRemeasureFonts).toHaveBeenCalledTimes(2);

      loader.remeasureWhenFontLoaded(monaco, 14, 'Roboto Mono, monospace');
      expect(loadSpy).toHaveBeenCalledWith('14px Roboto Mono, monospace');
      await Promise.resolve();
      expect(mockRemeasureFonts).toHaveBeenCalledTimes(3);
    } finally {
      if (originalFonts !== undefined) {
        Object.defineProperty(document, 'fonts', { configurable: true, value: originalFonts });
      } else {
        delete (document as unknown as { fonts?: unknown }).fonts;
      }
    }
  });
});
