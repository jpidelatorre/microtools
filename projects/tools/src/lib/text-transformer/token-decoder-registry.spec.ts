import { describe, it, expect } from 'vitest';
import { encodeBase64Url } from './codecs';
import {
  TokenDecoderRegistry,
  createDefaultTokenDecoderRegistry,
  jwtTokenDecoder,
} from './token-decoder-registry';

function makeJwt(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  sig = 'sig',
): string {
  return `${encodeBase64Url(JSON.stringify(header))}.${encodeBase64Url(JSON.stringify(payload))}.${sig}`;
}

describe('TokenDecoderRegistry', () => {
  const fixedNow = 1_700_000_000; // 2023-11-14T22:13:20.000Z

  it('registers jwtTokenDecoder by default', () => {
    const registry = createDefaultTokenDecoderRegistry();
    expect(registry.getAll().map((d) => d.id)).toEqual(['jwt']);
    expect(registry.get('jwt')).toBe(jwtTokenDecoder);
  });

  it('decodes a valid JWT with deterministic ISO + relative timestamps and non-verification notice', () => {
    const token = makeJwt(
      { alg: 'HS256', typ: 'JWT', kid: 'key-1' },
      { sub: 'user-42', iat: fixedNow - 3600, exp: fixedNow + 7200 },
    );

    const registry = createDefaultTokenDecoderRegistry();
    const result = registry.decode('jwt', token, fixedNow);

    expect(result.isValid).toBe(true);
    expect(result.tokenType).toBe('JWT');
    expect(result.status).toBe('valid');
    expect(result.badges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: 'alg', value: 'HS256' }),
        expect.objectContaining({ label: 'typ', value: 'JWT' }),
        expect.objectContaining({ label: 'kid', value: 'key-1' }),
      ]),
    );
    expect(result.sections.map((s) => s.id)).toEqual(['header', 'payload']);
    expect(result.sections[0].data['alg']).toBe('HS256');
    expect(result.sections[1].data['sub']).toBe('user-42');

    const expClaim = result.claims.find((c) => c.key === 'exp');
    expect(expClaim?.formatted).toContain('2023-11-15T00:13:20.000Z');
    expect(expClaim?.relative).toContain('in 2 hours');

    const iatClaim = result.claims.find((c) => c.key === 'iat');
    expect(iatClaim?.formatted).toContain('2023-11-14T21:13:20.000Z');
    expect(iatClaim?.relative).toContain('1 hour');

    expect(result.signature?.verified).toBe(false);
    expect(result.signature?.notice.toLowerCase()).toContain('not verified');
  });

  it('flags expired and not-yet-valid tokens with warnings', () => {
    const registry = createDefaultTokenDecoderRegistry();

    const expired = makeJwt({ alg: 'HS256' }, { exp: fixedNow - 120 });
    const expiredRes = registry.decode('jwt', expired, fixedNow);
    expect(expiredRes.isValid).toBe(true);
    expect(expiredRes.status).toBe('expired');
    expect(expiredRes.warnings?.length).toBeGreaterThan(0);

    const nbf = makeJwt({ alg: 'HS256' }, { nbf: fixedNow + 300, exp: fixedNow + 3600 });
    const nbfRes = registry.decode('jwt', nbf, fixedNow);
    expect(nbfRes.isValid).toBe(true);
    expect(nbfRes.status).toBe('not-yet-valid');
    expect(nbfRes.warnings?.length).toBeGreaterThan(0);
  });

  it('returns invalid status and error message on malformed tokens', () => {
    const registry = createDefaultTokenDecoderRegistry();

    const emptyRes = registry.decode('jwt', '', fixedNow);
    expect(emptyRes.isValid).toBe(false);
    expect(emptyRes.status).toBe('invalid');
    expect(emptyRes.error).toBeTruthy();

    const badParts = registry.decode('jwt', 'abc.def', fixedNow);
    expect(badParts.isValid).toBe(false);
    expect(badParts.status).toBe('invalid');
    expect(badParts.error).toContain('3 dot-separated parts');
  });

  it('supports custom decoders and detect()', () => {
    const registry = new TokenDecoderRegistry([jwtTokenDecoder]);
    registry.register({
      id: 'paseto',
      label: 'PASETO',
      detect: (input) => input.startsWith('v4.local.'),
      decode: () => ({
        isValid: true,
        tokenType: 'PASETO',
        status: 'valid',
        badges: [{ label: 'ver', value: 'v4' }],
        sections: [],
        claims: [],
      }),
    });

    expect(registry.detect('v4.local.abc')).toBe('paseto');
    expect(registry.decode('paseto', 'v4.local.abc').tokenType).toBe('PASETO');
  });
});
