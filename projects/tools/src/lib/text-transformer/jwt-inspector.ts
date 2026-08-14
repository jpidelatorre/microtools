import { decodeBase64 } from './codecs';

export interface JwtClaimItem {
  key: string;
  raw: unknown;
  formatted?: string;
}

export interface JwtInspectionResult {
  isValid: boolean;
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
  claims: JwtClaimItem[];
  isExpired?: boolean;
  error?: string;
}

export function inspectJwt(token: string): JwtInspectionResult {
  const cleanToken = (token ?? '').trim();
  if (!cleanToken) {
    return {
      isValid: false,
      header: {},
      payload: {},
      signature: '',
      claims: [],
      error: 'Empty JWT token provided',
    };
  }

  const parts = cleanToken.split('.');
  if (parts.length !== 3) {
    return {
      isValid: false,
      header: {},
      payload: {},
      signature: '',
      claims: [],
      error: `Invalid JWT format: expected 3 dot-separated parts, found ${parts.length}`,
    };
  }

  try {
    const headerStr = decodeBase64(parts[0]);
    const payloadStr = decodeBase64(parts[1]);
    const signature = parts[2];

    const header = JSON.parse(headerStr) as Record<string, unknown>;
    const payload = JSON.parse(payloadStr) as Record<string, unknown>;

    let isExpired: boolean | undefined = undefined;
    const nowSec = Math.floor(Date.now() / 1000);

    const claims: JwtClaimItem[] = Object.entries(payload).map(([key, value]) => {
      let formatted: string | undefined = undefined;

      if (['exp', 'iat', 'nbf', 'auth_time'].includes(key) && typeof value === 'number') {
        const date = new Date(value * 1000);
        const iso = date.toISOString();

        if (key === 'exp') {
          const expired = value < nowSec;
          isExpired = expired;
          formatted = expired
            ? `Expired at ${iso} (${formatRelativeTime(value - nowSec)})`
            : `Expires at ${iso} (in ${formatRelativeTime(value - nowSec)})`;
        } else if (key === 'iat') {
          formatted = `Issued at ${iso} (${formatRelativeTime(value - nowSec)} ago)`;
        } else if (key === 'nbf') {
          formatted = `Not before ${iso}`;
        } else {
          formatted = iso;
        }
      }

      return { key, raw: value, formatted };
    });

    return {
      isValid: true,
      header,
      payload,
      signature,
      claims,
      isExpired,
    };
  } catch (e) {
    return {
      isValid: false,
      header: {},
      payload: {},
      signature: '',
      claims: [],
      error: `Failed to decode JWT: ${e instanceof Error ? e.message : String(e)}`,
    };
  }
}

function formatRelativeTime(diffSeconds: number): string {
  const abs = Math.abs(diffSeconds);
  if (abs < 60) return `${abs} seconds`;
  if (abs < 3600) return `${Math.floor(abs / 60)} minutes`;
  if (abs < 86400) return `${Math.floor(abs / 3600)} hours`;
  return `${Math.floor(abs / 86400)} days`;
}
