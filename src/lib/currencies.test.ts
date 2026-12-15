import { describe, expect, it } from 'vitest';
import { currencySymbol } from './currencies';

describe('currencySymbol', () => {
  it('returns the narrow sign of every supported currency', () => {
    expect(currencySymbol('TRY', 'tr-TR')).toBe('₺');
    expect(currencySymbol('USD', 'tr-TR')).toBe('$');
    expect(currencySymbol('EUR', 'en-US')).toBe('€');
    expect(currencySymbol('GBP', 'en-US')).toBe('£');
  });

  it('falls back to the code for an invalid currency', () => {
    expect(currencySymbol('??', 'en-US')).toBe('??');
  });
});
