import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { MicroUrlService, ToolStatePayload } from './micro-url.service';

describe('MicroUrlService', () => {
  let service: MicroUrlService;

  const samplePayload: ToolStatePayload = {
    toolId: 'tracer-text-tool',
    inputs: { input: 'hello compressed world', flag: true, count: 42 },
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [MicroUrlService],
    });
    service = TestBed.inject(MicroUrlService);
  });

  it('should compress and decompress a tool state payload accurately', () => {
    const compressed = service.compressState(samplePayload);
    expect(typeof compressed).toBe('string');
    expect(compressed.length).toBeGreaterThan(0);

    const restored = service.decompressState(compressed);
    expect(restored).toEqual(samplePayload);
  });

  it('should create a shareable URL containing the tool id and hash payload', () => {
    const url = service.createShareUrl(samplePayload, 'https://microtools.dev');
    expect(url).toContain('https://microtools.dev');
    expect(url).toContain('#/tool/tracer-text-tool');
    expect(url).toContain('s=');
  });

  it('should restore payload from a URL hash string', () => {
    const compressed = service.compressState(samplePayload);
    const hash = `#/tool/tracer-text-tool?s=${compressed}`;

    const restored = service.restoreFromHash(hash);
    expect(restored).toEqual(samplePayload);
  });

  it('should return null for malformed or invalid hash payloads', () => {
    expect(service.restoreFromHash('')).toBeNull();
    expect(service.restoreFromHash('#/tool/unknown')).toBeNull();
    expect(service.restoreFromHash('#/tool/tracer?s=invalid!!!corrupted')).toBeNull();
  });
});
