import { Injectable } from '@angular/core';
import { MicrotoolDefinition, resolveInputRole } from '@microtools/plugin-sdk';
import LZString from 'lz-string';

export interface ToolStatePayload {
  toolId: string;
  inputs: Record<string, unknown>;
  options?: Record<string, unknown>;
  language?: string;
}

@Injectable({
  providedIn: 'root',
})
export class MicroUrlService {
  /** Compress a tool state payload into an encoded URI component string */
  compressState(payload: ToolStatePayload): string {
    const normalized: ToolStatePayload = {
      toolId: payload.toolId,
      inputs: payload.inputs,
      ...(payload.options !== undefined ? { options: payload.options } : {}),
      ...(payload.language && payload.language !== 'auto' ? { language: payload.language } : {}),
    };
    const json = JSON.stringify(normalized);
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
      baseUrl ??
      (typeof window !== 'undefined' ? window.location.origin : 'https://microtools.dev');
    const compressed = this.compressState(payload);
    return `${origin}/#/tool/${encodeURIComponent(payload.toolId)}?s=${compressed}`;
  }

  /** Check whether a URL hash contains a Micro-URL `s` state parameter */
  hasSharePayload(hash: string): boolean {
    if (!hash) return false;
    const queryIndex = hash.indexOf('?');
    if (queryIndex === -1) return false;
    const params = new URLSearchParams(hash.substring(queryIndex + 1));
    const s = params.get('s');
    return typeof s === 'string' && s.length > 0;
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

  /**
   * Normalizes a deserialized Micro-URL payload into a flat values map keyed by the tool's input param IDs.
   * Preserves backwards compatibility with legacy `{ inputs: { input: '...' } }` payloads.
   */
  normalizeInputsForTool(
    tool: MicrotoolDefinition,
    payload: ToolStatePayload,
  ): Record<string, unknown> {
    const merged: Record<string, unknown> = {
      ...(payload.options ?? {}),
      ...(payload.inputs ?? {}),
    };

    const primaryParam = tool.inputs.find(
      (param) => resolveInputRole(param, tool.inputs, tool.workspaceType) === 'primary',
    );

    if (
      primaryParam &&
      merged[primaryParam.id] === undefined &&
      typeof payload.inputs?.['input'] === 'string'
    ) {
      merged[primaryParam.id] = payload.inputs['input'];
    }

    // Migrate legacy Diff Studio payloads that stored `language` in `inputs`
    const hasLanguageInput = tool.inputs.some((p) => p.id === 'language');
    if (!hasLanguageInput && 'language' in merged) {
      delete merged['language'];
    }

    return merged;
  }

  /**
   * Extracts the selected language override from a Micro-URL payload,
   * migrating legacy Diff Studio `inputs.language` if present.
   */
  extractLanguageForTool(tool: MicrotoolDefinition, payload: ToolStatePayload): string | undefined {
    if (typeof payload.language === 'string' && payload.language.length > 0) {
      return payload.language;
    }

    const hasLanguageInput = tool.inputs.some((p) => p.id === 'language');
    if (!hasLanguageInput && typeof payload.inputs?.['language'] === 'string') {
      const legacyLang = payload.inputs['language'];
      if (legacyLang.length > 0) {
        return legacyLang;
      }
    }

    return undefined;
  }
}
