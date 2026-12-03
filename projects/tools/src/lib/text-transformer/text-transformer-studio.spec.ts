import { describe, it, expect } from 'vitest';
import { encodeBase64Url } from './codecs';
import { CaseAllData, textTransformerStudio } from './text-transformer-studio';
import { TokenDecodeResult } from './token-decoder-registry';

function makeJwt(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  sig = 'sig',
): string {
  return `${encodeBase64Url(JSON.stringify(header))}.${encodeBase64Url(JSON.stringify(payload))}.${sig}`;
}

describe('textTransformerStudio Microtool', () => {
  it('should have valid metadata, input roles, dynamic options, and visibility predicates', () => {
    expect(textTransformerStudio.id).toBe('text-transformer-studio');
    expect(textTransformerStudio.name).toBe('Text Transformer & Decoder');
    expect(textTransformerStudio.category).toBe('text');
    expect(textTransformerStudio.workspaceType).toBe('dual-editor');

    const byId = new Map(textTransformerStudio.inputs.map((i) => [i.id, i]));
    expect(byId.get('inputText')?.role).toBe('primary');

    const category = byId.get('transformCategory');
    expect(category?.role).toBe('option');
    expect(category?.ariaLabel).toBe('Transform Category');
    expect(category?.options?.map((o) => o.value)).toEqual(['case', 'line', 'codec', 'token']);

    const caseType = byId.get('caseType');
    expect(caseType?.role).toBe('option');
    expect(caseType?.options?.some((o) => o.value === 'slug')).toBe(true);
    expect(caseType?.options?.some((o) => o.value === 'all')).toBe(true);
    expect(caseType?.visibleWhen?.({})).toBe(true);
    expect(caseType?.visibleWhen?.({ transformCategory: 'case' })).toBe(true);
    expect(caseType?.visibleWhen?.({ transformCategory: 'codec' })).toBe(false);

    const lineOp = byId.get('lineOperation');
    expect(lineOp?.role).toBe('option');
    expect(lineOp?.options?.map((o) => o.value)).toEqual([
      'sort-asc',
      'sort-desc',
      'dedupe',
      'remove-empty',
      'trim',
    ]);
    expect(lineOp?.visibleWhen?.({ transformCategory: 'line' })).toBe(true);
    expect(lineOp?.visibleWhen?.({ transformCategory: 'case' })).toBe(false);

    const codecType = byId.get('codecType');
    expect(codecType?.role).toBe('option');
    expect(codecType?.options?.some((o) => o.value === 'base64url')).toBe(true);
    expect(codecType?.visibleWhen?.({ transformCategory: 'codec' })).toBe(true);
    expect(codecType?.visibleWhen?.({ transformCategory: 'case' })).toBe(false);

    const codecDir = byId.get('codecDirection');
    expect(codecDir?.role).toBe('option');
    expect(codecDir?.ariaLabel).toBe('Codec Direction');
    expect(codecDir?.visibleWhen?.({ transformCategory: 'codec' })).toBe(true);
    expect(codecDir?.visibleWhen?.({ transformCategory: 'jwt' })).toBe(false);
    expect(codecDir?.visibleWhen?.({ transformCategory: 'token' })).toBe(false);

    // Token format select is hidden when only 1 decoder (jwt) is registered
    const tokenFormat = byId.get('tokenFormat');
    expect(tokenFormat?.visibleWhen?.({ transformCategory: 'token' })).toBe(false);

    const tokenViewMode = byId.get('tokenViewMode');
    expect(tokenViewMode?.defaultValue).toBe('visual');
    expect(tokenViewMode?.visibleWhen?.({ transformCategory: 'token' })).toBe(true);
    expect(tokenViewMode?.visibleWhen?.({ transformCategory: 'jwt' })).toBe(true);
    expect(tokenViewMode?.visibleWhen?.({ transformCategory: 'case' })).toBe(false);
  });

  it('should transform case line-by-line and support Slugifier', async () => {
    const result = await textTransformerStudio.execute({
      inputText: 'hello world\nfoo_bar',
      transformCategory: 'case',
      caseType: 'camel',
    });

    expect(result.isValid).toBe(true);
    expect(result.output).toBe('helloWorld\nfooBar');
    expect(result.languages).toEqual({ input: 'plaintext', output: 'plaintext' });

    const slugResult = await textTransformerStudio.execute({
      inputText: 'Café Crème!',
      transformCategory: 'case',
      caseType: 'slug',
    });
    expect(slugResult.isValid).toBe(true);
    expect(slugResult.output).toBe('cafe-creme');
  });

  it('should render All Case Styles with plain-text fallback and structured items', async () => {
    const result = await textTransformerStudio.execute({
      inputText: 'hello world',
      transformCategory: 'case',
      caseType: 'all',
    });

    expect(result.isValid).toBe(true);
    expect(result.output).toContain('camelCase: helloWorld');
    expect(result.output).toContain('kebab-case: hello-world');
    expect(result.output).toContain('Slugifier (URL-Safe): hello-world');

    const data = result.data as CaseAllData;
    expect(data?.kind).toBe('case-all');
    expect(data?.items.length).toBe(9);
    expect(data?.items.find((i) => i.id === 'camel')?.value).toBe('helloWorld');
  });

  it('should execute Line Utilities', async () => {
    const sorted = await textTransformerStudio.execute({
      inputText: 'b\nA\nc',
      transformCategory: 'line',
      lineOperation: 'sort-asc',
    });
    expect(sorted.isValid).toBe(true);
    expect(sorted.output).toBe('A\nb\nc');

    const deduped = await textTransformerStudio.execute({
      inputText: 'x\ny\nx\nz',
      transformCategory: 'line',
      lineOperation: 'dedupe',
    });
    expect(deduped.output).toBe('x\ny\nz');
  });

  it('should encode and decode Base64 and Base64URL and emit error diagnostics on invalid decode', async () => {
    const encResult = await textTransformerStudio.execute({
      inputText: 'subjects?_d=1&test=true',
      transformCategory: 'codec',
      codecType: 'base64url',
      codecDirection: 'encode',
    });

    expect(encResult.isValid).toBe(true);
    expect(encResult.output).not.toContain('+');
    expect(encResult.output).not.toContain('/');

    const decResult = await textTransformerStudio.execute({
      inputText: encResult.output,
      transformCategory: 'codec',
      codecType: 'base64url',
      codecDirection: 'decode',
    });
    expect(decResult.isValid).toBe(true);
    expect(decResult.output).toBe('subjects?_d=1&test=true');

    const errResult = await textTransformerStudio.execute({
      inputText: 'abc', // odd length hex
      transformCategory: 'codec',
      codecType: 'hex',
      codecDirection: 'decode',
    });
    expect(errResult.isValid).toBe(false);
    expect(errResult.diagnostics).toEqual([
      expect.objectContaining({
        severity: 'error',
        source: 'text-transformer',
      }),
    ]);
  });

  it('should normalize legacy jwt category to token and fall back unknown extension IDs', async () => {
    const sampleToken =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

    const result = await textTransformerStudio.execute({
      inputText: sampleToken,
      transformCategory: 'jwt',
    });

    expect(result.isValid).toBe(true);
    expect(result.output).toContain('John Doe');
    const data = result.data as TokenDecodeResult;
    expect(data.tokenType).toBe('JWT');
    expect(data.sections[0].data['alg']).toBe('HS256');
    expect(result.languages).toEqual({ input: 'plaintext', output: 'json' });

    const fallbackCase = await textTransformerStudio.execute({
      inputText: 'hello world',
      transformCategory: 'case',
      caseType: 'unknown-style' as never,
    });
    expect(fallbackCase.isValid).toBe(true);
    expect(fallbackCase.output).toBe('helloWorld');
  });

  it('should emit error diagnostic on invalid token and warning diagnostic on expired token', async () => {
    const badToken = await textTransformerStudio.execute({
      inputText: 'invalid.token',
      transformCategory: 'token',
    });
    expect(badToken.isValid).toBe(false);
    expect(badToken.diagnostics).toEqual([
      expect.objectContaining({
        severity: 'error',
        source: 'text-transformer',
      }),
    ]);

    const expiredToken = makeJwt({ alg: 'HS256' }, { exp: 1000 });
    const expiredResult = await textTransformerStudio.execute({
      inputText: expiredToken,
      transformCategory: 'token',
    });
    expect(expiredResult.isValid).toBe(true);
    expect(expiredResult.diagnostics).toEqual([
      expect.objectContaining({
        severity: 'warning',
        source: 'text-transformer',
      }),
    ]);
  });
});
