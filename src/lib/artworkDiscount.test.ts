import { describe, expect, it } from 'vitest';
import { isValidDiscountInput, MAX_DISCOUNT_PERCENT } from './artworkDiscount';

describe('isValidDiscountInput', () => {
  it('caps at 20 percent', () => {
    expect(MAX_DISCOUNT_PERCENT).toBe(20);
  });

  it.each(['', '  ', '0', '15', '20'])('accepts %j', (raw) => {
    expect(isValidDiscountInput(raw)).toBe(true);
  });

  it.each(['21', '50', '100', '-1', '10.5', 'abc'])('rejects %j', (raw) => {
    expect(isValidDiscountInput(raw)).toBe(false);
  });
});
