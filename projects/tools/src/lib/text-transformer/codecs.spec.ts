import { describe, it, expect } from 'vitest';
import {
  encodeBase64,
  decodeBase64,
  encodeBase64Url,
  decodeBase64Url,
  encodeUrl,
  decodeUrl,
  encodeHex,
  decodeHex,
  encodeBinary,
  decodeBinary,
  encodeHtml,
  decodeHtml,
} from './codecs';

describe('TextCodecs', () => {
  const unicodeSample = 'Hello 🌍 こんにちは ✨';

  describe('Base64 Codec', () => {
    it('should encode and decode standard ASCII strings', () => {
      const encoded = encodeBase64('Hello World');
      expect(encoded).toBe('SGVsbG8gV29ybGQ=');
      expect(decodeBase64(encoded)).toBe('Hello World');
    });

    it('should encode and decode full UTF-8 multi-byte Unicode strings', () => {
      const encoded = encodeBase64(unicodeSample);
      expect(decodeBase64(encoded)).toBe(unicodeSample);
    });

    it('should support URL-safe Base64 without + and /', () => {
      const sample = 'subjects?_d=1&test=true';
      const urlSafe = encodeBase64(sample, true);
      expect(urlSafe).not.toContain('+');
      expect(urlSafe).not.toContain('/');
      expect(decodeBase64(urlSafe)).toBe(sample);
    });

    it('should provide explicit encodeBase64Url and decodeBase64Url helpers', () => {
      const sample = 'subjects?_d=1&test=true';
      const encoded = encodeBase64Url(sample);
      expect(encoded).not.toContain('+');
      expect(encoded).not.toContain('/');
      expect(encoded).not.toContain('=');
      expect(decodeBase64Url(encoded)).toBe(sample);
    });
  });

  describe('URL Codec', () => {
    it('should encode and decode URI components', () => {
      const sample = 'https://microtools.dev/search?q=hello world&filter=true#anchor';
      const encoded = encodeUrl(sample);
      expect(encoded).toContain('%20');
      expect(decodeUrl(encoded)).toBe(sample);
    });
  });

  describe('Hex Codec', () => {
    it('should encode and decode hex strings', () => {
      const encoded = encodeHex('Hello');
      expect(encoded.toLowerCase()).toBe('48656c6c6f');
      expect(decodeHex(encoded)).toBe('Hello');
    });

    it('should handle spaced hex formatting', () => {
      const encodedWithSpaces = encodeHex('Hello', true);
      expect(encodedWithSpaces.toLowerCase()).toBe('48 65 6c 6c 6f');
      expect(decodeHex(encodedWithSpaces)).toBe('Hello');
    });
  });

  describe('Binary Codec', () => {
    it('should encode and decode binary bit strings', () => {
      const encoded = encodeBinary('Hi');
      expect(encoded).toBe('01001000 01101001');
      expect(decodeBinary(encoded)).toBe('Hi');
    });
  });

  describe('HTML Entity Codec', () => {
    it('should encode HTML special characters', () => {
      const raw = '<div class="test">Hello & Goodbye</div>';
      const encoded = encodeHtml(raw);
      expect(encoded).toBe('&lt;div class=&quot;test&quot;&gt;Hello &amp; Goodbye&lt;/div&gt;');
      expect(decodeHtml(encoded)).toBe(raw);
    });
  });
});
