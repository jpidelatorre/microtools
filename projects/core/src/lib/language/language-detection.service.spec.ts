import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import {
  LanguageDetectionService,
  LanguageFormatValidator,
  provideLanguageFormatValidators,
} from './language-detection.service';

describe('LanguageDetectionService', () => {
  function setup(validators: LanguageFormatValidator[] = []): LanguageDetectionService {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: validators.length > 0 ? [provideLanguageFormatValidators(...validators)] : [],
    });
    return TestBed.inject(LanguageDetectionService);
  }

  it('returns plaintext for empty or whitespace-only input', () => {
    const service = setup();
    expect(service.detect('')).toBe('plaintext');
    expect(service.detect('   \n\t  ')).toBe('plaintext');
  });

  it('returns plaintext for short ambiguous prose below confidence threshold', () => {
    const service = setup();
    expect(service.detect('hello world')).toBe('plaintext');
    expect(service.detect('just a note')).toBe('plaintext');
  });

  it('disambiguates HTML before XML validators in Stage 1', () => {
    const xmlValidator: LanguageFormatValidator = {
      id: 'xml',
      priority: 10,
      validate: (text) => text.startsWith('<'),
    };
    const service = setup([xmlValidator]);

    expect(service.detect('<!DOCTYPE html><html><body>Hi</body></html>')).toBe('html');
    expect(service.detect('<div class="card"><span>Hello</span></div>')).toBe('html');
    expect(service.detect('<root><item id="1">value</item></root>')).toBe('xml');
  });

  it('detects strict JSON in Stage 1', () => {
    const service = setup();
    expect(service.detect('{"name":"microtools","count":2}')).toBe('json');
    expect(service.detect('[1, 2, 3]')).toBe('json');
  });

  it('runs injected Stage-1 validators in priority order', () => {
    const yamlValidator: LanguageFormatValidator = {
      id: 'yaml',
      priority: 50,
      validate: (text) => text.includes('\n') && /^\s*[\w-]+:\s*.+/m.test(text),
    };
    const tomlValidator: LanguageFormatValidator = {
      id: 'toml',
      priority: 30,
      validate: (text) => /^\[[\w.-]+\]/m.test(text),
    };
    const service = setup([yamlValidator, tomlValidator]);

    expect(service.detect('[package]\nname = "microtools"')).toBe('toml');
    expect(service.detect('name: microtools\nversion: 1.0.0')).toBe('yaml');
  });

  it('detects scripts via shebangs in Stage 2', () => {
    const service = setup();
    expect(service.detect('#!/usr/bin/env bash\necho "hi"')).toBe('shell');
    expect(service.detect('#!/usr/bin/env python3\nx = 1')).toBe('python');
    expect(service.detect('#!/usr/bin/env node\nconst x = 1;')).toBe('javascript');
  });

  it('detects high-frequency programming and markup languages in Stage 2', () => {
    const service = setup();

    expect(
      service.detect(
        'export interface User {\n  id: string;\n  count: number;\n}\nconst u: User = { id: "1", count: 2 };',
      ),
    ).toBe('typescript');

    expect(
      service.detect(
        'const sum = (a, b) => a + b;\nmodule.exports = { sum };\nconsole.log(sum(1, 2));',
      ),
    ).toBe('javascript');

    expect(
      service.detect(
        'def greet(name: str) -> str:\n    return f"Hello {name}"\n\nif __name__ == "__main__":\n    print(greet("world"))',
      ),
    ).toBe('python');

    expect(
      service.detect('fn main() {\n    let mut count = 0;\n    println!("Count: {}", count);\n}'),
    ).toBe('rust');

    expect(
      service.detect('package main\n\nimport "fmt"\n\nfunc main() {\n    fmt.Println("hi")\n}'),
    ).toBe('go');

    expect(
      service.detect('SELECT u.id, u.email FROM users u INNER JOIN orders o ON o.user_id = u.id;'),
    ).toBe('sql');

    expect(
      service.detect('.btn-primary {\n  display: flex;\n  background-color: var(--accent);\n}'),
    ).toBe('css');

    expect(service.detect('FROM node:22-alpine\nWORKDIR /app\nCOPY . .\nRUN npm ci')).toBe(
      'dockerfile',
    );

    expect(
      service.detect(
        '# Heading\n\nSee [docs](https://example.com) for details.\n\n```ts\nconst x = 1;\n```',
      ),
    ).toBe('markdown');
  });

  it('bounds inspection to a prefix so huge inputs stay fast', () => {
    const service = setup();
    const huge = `const fn = (x: number): number => x + 1;\ninterface Foo { a: string; }\n${'a'.repeat(50_000)}`;
    const start = performance.now();
    const detected = service.detect(huge);
    const elapsed = performance.now() - start;

    expect(detected).toBe('typescript');
    expect(elapsed).toBeLessThan(50);
  });

  it('detects valid JSON larger than the 12 KB Stage-2 heuristic prefix', () => {
    const service = setup();
    const largeJson = JSON.stringify({
      items: Array.from({ length: 2000 }, (_, i) => ({ id: i })),
    });
    expect(largeJson.length).toBeGreaterThan(12_288);
    expect(service.detect(largeJson)).toBe('json');
  });
});
