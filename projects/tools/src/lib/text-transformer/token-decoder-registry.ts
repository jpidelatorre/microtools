import { decodeBase64 } from './codecs';

export type TokenValidityStatus = 'valid' | 'expired' | 'not-yet-valid' | 'invalid';

export interface TokenBadge {
  label: string;
  value: string;
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'error';
}

export interface TokenClaimItem {
  key: string;
  raw: unknown;
  formatted?: string;
  relative?: string;
}

export interface TokenSection {
  id: string;
  title: string;
  data: Record<string, unknown>;
  rawJson: string;
}

export interface TokenDecodeResult {
  isValid: boolean;
  tokenType: string;
  status: TokenValidityStatus;
  badges: TokenBadge[];
  sections: TokenSection[];
  claims: TokenClaimItem[];
  signature?: {
    present: boolean;
    value: string;
    verified: false;
    notice: string;
  };
  error?: string;
  warnings?: string[];
}

export interface TokenDecoderExtension {
  id: string;
  label: string;
  detect?: (input: string) => boolean;
  decode: (input: string, nowSeconds?: number) => TokenDecodeResult;
}

function formatRelativeDuration(diffSeconds: number): string {
  const abs = Math.abs(diffSeconds);
  if (abs < 60) return `${abs} ${abs === 1 ? 'second' : 'seconds'}`;
  if (abs < 3600) {
    const mins = Math.floor(abs / 60);
    return `${mins} ${mins === 1 ? 'minute' : 'minutes'}`;
  }
  if (abs < 86400) {
    const hours = Math.floor(abs / 3600);
    return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  }
  const days = Math.floor(abs / 86400);
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

function formatClaimTimestamp(
  key: string,
  value: number,
  nowSec: number
): { formatted: string; relative: string } {
  const iso = new Date(value * 1000).toISOString();
  const diff = value - nowSec;
  const rel = diff >= 0 ? `in ${formatRelativeDuration(diff)}` : `${formatRelativeDuration(diff)} ago`;

  if (key === 'exp') {
    return {
      formatted: diff < 0 ? `Expired at ${iso} (${rel})` : `Expires at ${iso} (${rel})`,
      relative: rel,
    };
  }
  if (key === 'iat') {
    return {
      formatted: `Issued at ${iso} (${rel})`,
      relative: rel,
    };
  }
  if (key === 'nbf') {
    return {
      formatted: diff > 0 ? `Not valid before ${iso} (${rel})` : `Valid since ${iso} (${rel})`,
      relative: rel,
    };
  }
  return { formatted: `${iso} (${rel})`, relative: rel };
}

function invalidJwtResult(error: string): TokenDecodeResult {
  return {
    isValid: false,
    tokenType: 'JWT',
    status: 'invalid',
    badges: [],
    sections: [],
    claims: [],
    error,
  };
}

export const jwtTokenDecoder: TokenDecoderExtension = {
  id: 'jwt',
  label: 'JWT (JSON Web Token)',
  detect: (input: string) => {
    const parts = (input ?? '').trim().split('.');
    return parts.length === 3 && parts[0].startsWith('eyJ');
  },
  decode: (input: string, nowSeconds?: number): TokenDecodeResult => {
    const cleanToken = (input ?? '').trim();
    if (!cleanToken) {
      return invalidJwtResult('Empty JWT token provided');
    }

    const parts = cleanToken.split('.');
    if (parts.length !== 3) {
      return invalidJwtResult(
        `Invalid JWT format: expected 3 dot-separated parts, found ${parts.length}`
      );
    }

    try {
      const header = JSON.parse(decodeBase64(parts[0])) as Record<string, unknown>;
      const payload = JSON.parse(decodeBase64(parts[1])) as Record<string, unknown>;
      const signatureValue = parts[2];
      const nowSec = nowSeconds ?? Math.floor(Date.now() / 1000);

      const warnings: string[] = [];
      let status: TokenValidityStatus = 'valid';

      if (typeof payload['exp'] === 'number' && payload['exp'] < nowSec) {
        status = 'expired';
        warnings.push(
          `Token expired at ${new Date(payload['exp'] * 1000).toISOString()}`
        );
      } else if (typeof payload['nbf'] === 'number' && payload['nbf'] > nowSec) {
        status = 'not-yet-valid';
        warnings.push(
          `Token not valid before ${new Date(payload['nbf'] * 1000).toISOString()}`
        );
      }

      const badges: TokenBadge[] = [];
      if (typeof header['alg'] === 'string') {
        badges.push({ label: 'alg', value: header['alg'], tone: 'info' });
      }
      if (typeof header['typ'] === 'string') {
        badges.push({ label: 'typ', value: header['typ'], tone: 'neutral' });
      }
      if (typeof header['kid'] === 'string') {
        badges.push({ label: 'kid', value: header['kid'], tone: 'neutral' });
      }

      const claims: TokenClaimItem[] = Object.entries(payload).map(([key, value]) => {
        if (['exp', 'iat', 'nbf', 'auth_time'].includes(key) && typeof value === 'number') {
          const ts = formatClaimTimestamp(key, value, nowSec);
          return { key, raw: value, formatted: ts.formatted, relative: ts.relative };
        }
        return { key, raw: value };
      });

      const sections: TokenSection[] = [
        {
          id: 'header',
          title: 'Header',
          data: header,
          rawJson: JSON.stringify(header, null, 2),
        },
        {
          id: 'payload',
          title: 'Payload',
          data: payload,
          rawJson: JSON.stringify(payload, null, 2),
        },
      ];

      return {
        isValid: true,
        tokenType: 'JWT',
        status,
        badges,
        sections,
        claims,
        signature: {
          present: signatureValue.length > 0,
          value: signatureValue,
          verified: false,
          notice: 'Signature not verified — client-side decode only',
        },
        warnings: warnings.length > 0 ? warnings : undefined,
      };
    } catch (e) {
      return invalidJwtResult(
        `Failed to decode JWT: ${e instanceof Error ? e.message : String(e)}`
      );
    }
  },
};

export const BUILT_IN_TOKEN_DECODERS: readonly TokenDecoderExtension[] = [jwtTokenDecoder];

/**
 * Registry of token decoder extensions (e.g. JWT, PASETO, etc.).
 */
export class TokenDecoderRegistry {
  private readonly decoders = new Map<string, TokenDecoderExtension>();

  constructor(decoders: readonly TokenDecoderExtension[] = []) {
    for (const decoder of decoders) {
      this.register(decoder);
    }
  }

  register(decoder: TokenDecoderExtension): void {
    this.decoders.set(decoder.id, decoder);
  }

  get(id: string): TokenDecoderExtension | undefined {
    return this.decoders.get(id);
  }

  getAll(): TokenDecoderExtension[] {
    return Array.from(this.decoders.values());
  }

  detect(input: string, fallback = 'jwt'): string {
    const trimmed = (input ?? '').trim();
    if (!trimmed) return fallback;
    for (const decoder of this.getAll()) {
      if (decoder.detect?.(trimmed)) {
        return decoder.id;
      }
    }
    return fallback;
  }

  decode(id: string, input: string, nowSeconds?: number): TokenDecodeResult {
    const decoder = this.get(id);
    if (!decoder) {
      return {
        isValid: false,
        tokenType: id,
        status: 'invalid',
        badges: [],
        sections: [],
        claims: [],
        error: `Unknown token decoder: ${id}`,
      };
    }
    return decoder.decode(input, nowSeconds);
  }
}

export function createDefaultTokenDecoderRegistry(): TokenDecoderRegistry {
  return new TokenDecoderRegistry(BUILT_IN_TOKEN_DECODERS);
}

export const defaultTokenDecoderRegistry = createDefaultTokenDecoderRegistry();
