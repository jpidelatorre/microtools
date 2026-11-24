import 'fake-indexeddb/auto';
import { ApplicationInitStatus } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { ToolRegistryService } from '@microtools/core';
import { MONACO_LANGUAGE_CONTRIBUTIONS, MonacoLanguageContribution } from '@microtools/ui';
import { appConfig } from './app.config';

describe('appConfig', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [...appConfig.providers],
    }).compileComponents();
    await TestBed.inject(ApplicationInitStatus).donePromise;
  });

  it('registers only the 3 production studios and excludes tracerTool', () => {
    const registry = TestBed.inject(ToolRegistryService);
    const ids = registry.allTools().map((t) => t.id);

    expect(ids).toHaveLength(3);
    expect(ids).toContain('text-data-studio');
    expect(ids).toContain('text-transformer-studio');
    expect(ids).toContain('diff-studio');
    expect(ids).not.toContain('tracer-text-tool');
  });

  it('registers tomlLanguageContribution via provideMonacoLanguages', () => {
    const raw = TestBed.inject(MONACO_LANGUAGE_CONTRIBUTIONS, null) as
      | readonly (MonacoLanguageContribution | readonly MonacoLanguageContribution[])[]
      | null;
    const flat = (raw ?? []).flat();
    expect(flat.some((c) => c.id === 'toml')).toBe(true);
  });
});
