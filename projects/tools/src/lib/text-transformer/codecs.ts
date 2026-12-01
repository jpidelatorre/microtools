// 1. Base64 UTF-8 Codec
export function encodeBase64(text: string, urlSafe = false): string {
  if (!text) return '';
  const bytes = new TextEncoder().encode(text);
  let binStr = '';
  for (let i = 0; i < bytes.length; i++) {
    binStr += String.fromCharCode(bytes[i]);
  }
  let base64 = btoa(binStr);
  if (urlSafe) {
    base64 = base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  return base64;
}

export function decodeBase64(base64: string): string {
  if (!base64) return '';
  let str = base64.trim().replace(/-/g, '+').replace(/_/g, '/');
  // Pad with '=' if needed
  while (str.length % 4 !== 0) {
    str += '=';
  }
  const binStr = atob(str);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/** Encodes text using URL-safe Base64 without padding. */
export function encodeBase64Url(text: string): string {
  return encodeBase64(text, true);
}

/** Decodes URL-safe Base64 text. */
export function decodeBase64Url(base64Url: string): string {
  return decodeBase64(base64Url);
}

// 2. URL Codec
export function encodeUrl(text: string): string {
  if (!text) return '';
  return encodeURIComponent(text);
}

export function decodeUrl(text: string): string {
  if (!text) return '';
  return decodeURIComponent(text);
}

// 3. Hex Codec
export function encodeHex(text: string, spaced = false): string {
  if (!text) return '';
  const bytes = new TextEncoder().encode(text);
  const hexParts: string[] = [];
  for (let i = 0; i < bytes.length; i++) {
    hexParts.push(bytes[i].toString(16).padStart(2, '0'));
  }
  return hexParts.join(spaced ? ' ' : '');
}

export function decodeHex(hex: string): string {
  if (!hex) return '';
  const cleanHex = hex.replace(/[\s\r\n]+/g, '');
  if (cleanHex.length % 2 !== 0) {
    throw new Error('Invalid Hex string: odd number of characters');
  }
  const bytes = new Uint8Array(cleanHex.length / 2);
  for (let i = 0; i < cleanHex.length; i += 2) {
    bytes[i / 2] = parseInt(cleanHex.substr(i, 2), 16);
  }
  return new TextDecoder().decode(bytes);
}

// 4. Binary Codec
export function encodeBinary(text: string): string {
  if (!text) return '';
  const bytes = new TextEncoder().encode(text);
  const binParts: string[] = [];
  for (let i = 0; i < bytes.length; i++) {
    binParts.push(bytes[i].toString(2).padStart(8, '0'));
  }
  return binParts.join(' ');
}

export function decodeBinary(binary: string): string {
  if (!binary) return '';
  const cleanBin = binary.replace(/[\s\r\n]+/g, '');
  if (cleanBin.length % 8 !== 0) {
    throw new Error('Invalid Binary string: length is not a multiple of 8 bits');
  }
  const bytes = new Uint8Array(cleanBin.length / 8);
  for (let i = 0; i < cleanBin.length; i += 8) {
    bytes[i / 8] = parseInt(cleanBin.substr(i, 8), 2);
  }
  return new TextDecoder().decode(bytes);
}

// 5. HTML Entity Codec
const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function encodeHtml(text: string): string {
  if (!text) return '';
  return text.replace(/[&<>"']/g, (m) => HTML_ENTITIES[m] ?? m);
}

export function decodeHtml(html: string): string {
  if (!html) return '';
  return html
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    );
}
