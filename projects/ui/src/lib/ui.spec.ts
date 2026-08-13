import { describe, it, expect } from 'vitest';
import { UI_VERSION } from '../public-api';

describe('UI Library', () => {
  it('should export UI_VERSION', () => {
    expect(UI_VERSION).toBe('0.0.1');
  });
});
