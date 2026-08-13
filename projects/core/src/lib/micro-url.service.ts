import { Injectable } from '@angular/core';
import LZString from 'lz-string';

export interface ToolStatePayload {
  toolId: string;
  inputs: Record<string, unknown>;
  options?: Record<string, unknown>;
}

@Injectable({
  providedIn: 'root',
})
export class MicroUrlService {
  /** Compress a tool state payload into an encoded URI component string */
  compressState(payload: ToolStatePayload): string {
    const json = JSON.stringify(payload);
    return LZString.compressToEncodedURIComponent(json);
  }

  /** Decompress an encoded URI component string back into a ToolStatePayload */
  decompressState(compressed: string): ToolStatePayload | null {
    if (!compressed) return null;
    try {
      const decompressed = LZString.decompressFromEncodedURIComponent(compressed);
      if (!decompressed) return null;
      const parsed = JSON.parse(decompressed) as ToolStatePayload;
      if (parsed && typeof parsed.toolId === 'string' && typeof parsed.inputs === 'object') {
        return parsed;
      }
    } catch (e) {
      console.warn('Failed to parse decompressed micro-URL state:', e);
    }
    return null;
  }

  /** Generate a full share URL containing the compressed hash */
  createShareUrl(payload: ToolStatePayload, baseUrl?: string): string {
    const origin =
      baseUrl ?? (typeof window !== 'undefined' ? window.location.origin : 'https://microtools.dev');
    const compressed = this.compressState(payload);
    return `${origin}/#/tool/${encodeURIComponent(payload.toolId)}?s=${compressed}`;
  }

  /** Parse and restore payload from a URL hash string (e.g. `#/tool/json?s=...`) */
  restoreFromHash(hash: string): ToolStatePayload | null {
    if (!hash) return null;
    const queryIndex = hash.indexOf('?');
    if (queryIndex === -1) return null;

    const queryString = hash.substring(queryIndex + 1);
    const params = new URLSearchParams(queryString);
    const compressedPayload = params.get('s');
    if (!compressedPayload) return null;

    return this.decompressState(compressedPayload);
  }
}
