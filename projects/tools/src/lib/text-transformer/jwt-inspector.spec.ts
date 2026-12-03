import { describe, it, expect } from 'vitest';
import { inspectJwt } from './jwt-inspector';
import { encodeBase64 } from './codecs';

describe('JwtInspector', () => {
  function createSampleJwt(
    headerObj: Record<string, unknown>,
    payloadObj: Record<string, unknown>,
  ): string {
    const header = encodeBase64(JSON.stringify(headerObj), true);
    const payload = encodeBase64(JSON.stringify(payloadObj), true);
    const signature = 'fake_signature_hash';
    return `${header}.${payload}.${signature}`;
  }

  it('should decode and parse valid JWT header and payload', () => {
    const token = createSampleJwt(
      { alg: 'HS256', typ: 'JWT' },
      { sub: '1234567890', name: 'Alice', admin: true },
    );

    const result = inspectJwt(token);
    expect(result.isValid).toBe(true);
    expect(result.header['alg']).toBe('HS256');
    expect(result.payload['name']).toBe('Alice');
    expect(result.signature).toBe('fake_signature_hash');
  });

  it('should format timestamp claims (iat, exp) and evaluate expiration', () => {
    const pastTime = Math.floor(Date.now() / 1000) - 3600; // 1 hour ago
    const futureTime = Math.floor(Date.now() / 1000) + 3600; // 1 hour in future

    const expiredToken = createSampleJwt(
      { alg: 'RS256', typ: 'JWT' },
      { sub: 'user-1', exp: pastTime, iat: pastTime - 3600 },
    );

    const expiredResult = inspectJwt(expiredToken);
    expect(expiredResult.isValid).toBe(true);
    expect(expiredResult.isExpired).toBe(true);

    const expClaim = expiredResult.claims.find((c) => c.key === 'exp');
    expect(expClaim).toBeDefined();
    expect(expClaim?.formatted).toContain('Expired');

    const validToken = createSampleJwt(
      { alg: 'RS256', typ: 'JWT' },
      { sub: 'user-2', exp: futureTime },
    );
    const validResult = inspectJwt(validToken);
    expect(validResult.isExpired).toBe(false);
  });

  it('should return error diagnostics on malformed JWT tokens', () => {
    expect(inspectJwt('').isValid).toBe(false);
    expect(inspectJwt('single-part-token').isValid).toBe(false);
    expect(inspectJwt('part1.part2').isValid).toBe(false);
    expect(inspectJwt('not_base64.not_base64.sig').isValid).toBe(false);
  });
});
