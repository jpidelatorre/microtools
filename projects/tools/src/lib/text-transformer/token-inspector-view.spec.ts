import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TokenDecodeResult } from './token-decoder-registry';
import { TokenInspectorView } from './token-inspector-view';

describe('TokenInspectorView', () => {
  let fixture: ComponentFixture<TokenInspectorView>;

  const sampleDecoded: TokenDecodeResult = {
    isValid: true,
    tokenType: 'JWT',
    status: 'expired',
    badges: [
      { label: 'alg', value: 'HS256', tone: 'info' },
      { label: 'typ', value: 'JWT', tone: 'neutral' },
    ],
    sections: [
      {
        id: 'header',
        title: 'Header',
        data: { alg: 'HS256', typ: 'JWT' },
        rawJson: '{\n  "alg": "HS256",\n  "typ": "JWT"\n}',
      },
      {
        id: 'payload',
        title: 'Payload',
        data: { sub: '123', exp: 1000 },
        rawJson: '{\n  "sub": "123",\n  "exp": 1000\n}',
      },
    ],
    claims: [
      {
        key: 'exp',
        raw: 1000,
        formatted: 'Expired at 1970-01-01T00:16:40.000Z (1000 days ago)',
        relative: '1000 days ago',
      },
    ],
    signature: {
      present: true,
      value: 'sig',
      verified: false,
      notice: 'Signature not verified — client-side decode only',
    },
    warnings: ['Token expired at 1970-01-01T00:16:40.000Z'],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TokenInspectorView],
    }).compileComponents();

    fixture = TestBed.createComponent(TokenInspectorView);
  });

  it('renders validity banner, badges, non-verification notice, sections, and timestamp claims', () => {
    fixture.componentRef.setInput('tokenResult', sampleDecoded);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const banner = el.querySelector('.validity-banner');
    expect(banner?.getAttribute('data-status')).toBe('expired');
    expect(banner?.textContent).toContain('Expired');
    expect(el.textContent).toContain('HS256');
    expect(el.textContent).toContain('Signature not verified');
    expect(el.querySelectorAll('.token-card').length).toBe(2);
    expect(el.textContent).toContain('Expired at 1970-01-01T00:16:40.000Z');
  });

  it('announces copy confirmation via aria-live="polite"', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    fixture.componentRef.setInput('tokenResult', sampleDecoded);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const copyBtn = el.querySelector('button[aria-label="Copy Header JSON"]') as HTMLButtonElement;
    copyBtn.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(writeText).toHaveBeenCalledWith(sampleDecoded.sections[0].rawJson);
    const liveRegion = el.querySelector('[aria-live="polite"]');
    expect(liveRegion?.textContent).toContain('Copied Header JSON to clipboard');
  });
});
