import { describe, it, expect } from 'vitest';
import { AllCaseStylesView } from './all-case-styles-view';
import { textTransformerStudio } from './text-transformer-studio';
import { textTransformerStudioUi } from './text-transformer-studio-ui';
import { TokenInspectorView } from './token-inspector-view';

describe('textTransformerStudioUi', () => {
  it('resolves AllCaseStylesView when caseType is all', async () => {
    const result = await textTransformerStudio.execute({
      inputText: 'hello world',
      transformCategory: 'case',
      caseType: 'all',
    });

    const resolved = textTransformerStudioUi.resolveOutputComponent?.(
      { transformCategory: 'case', caseType: 'all' },
      result
    );
    expect(resolved?.component).toBe(AllCaseStylesView);
    expect(resolved?.inputs?.['items']).toBeDefined();
  });

  it('resolves TokenInspectorView for visual mode and null for raw mode', async () => {
    const token =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.sig';
    const result = await textTransformerStudio.execute({
      inputText: token,
      transformCategory: 'token',
    });

    const visual = textTransformerStudioUi.resolveOutputComponent?.(
      { transformCategory: 'token', tokenViewMode: 'visual' },
      result
    );
    expect(visual?.component).toBe(TokenInspectorView);

    const legacyVisual = textTransformerStudioUi.resolveOutputComponent?.(
      { transformCategory: 'jwt' },
      result
    );
    expect(legacyVisual?.component).toBe(TokenInspectorView);

    const raw = textTransformerStudioUi.resolveOutputComponent?.(
      { transformCategory: 'token', tokenViewMode: 'raw' },
      result
    );
    expect(raw).toBeNull();
  });
});
