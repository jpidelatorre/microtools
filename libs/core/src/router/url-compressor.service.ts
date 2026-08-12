import LZString from 'lz-string';

export class UrlCompressorService {
  /**
   * Compress arbitrary payload into a URL-encoded string payload.
   */
  static compressPayload(payload: any): string {
    try {
      const jsonStr = JSON.stringify(payload);
      return LZString.compressToEncodedURIComponent(jsonStr);
    } catch (err) {
      console.error('Failed to compress URL payload', err);
      return '';
    }
  }

  /**
   * Decompress encoded URL payload string back into JSON data object.
   */
  static decompressPayload<T = any>(compressed: string): T | null {
    try {
      if (!compressed) return null;
      const jsonStr = LZString.decompressFromEncodedURIComponent(compressed);
      if (!jsonStr) return null;
      return JSON.parse(jsonStr) as T;
    } catch (err) {
      console.error('Failed to decompress URL payload', err);
      return null;
    }
  }

  /**
   * Generate a full shareable micro-URL given a tool route path and inputs payload.
   */
  static generateShareUrl(baseUrl: string, toolId: string, payload: any): string {
    const encoded = this.compressPayload(payload);
    return `${baseUrl}/#/tools/${toolId}?state=${encoded}`;
  }
}
