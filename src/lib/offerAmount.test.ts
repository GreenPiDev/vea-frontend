import { describe, expect, it } from 'vitest';
import { isOfferAmountTooLarge, MAX_OFFER_AMOUNT_MAJOR, MAX_OFFER_AMOUNT_MINOR, toMinorUnits } from './offerAmount';

describe('offerAmount', () => {
  it('mirrors the API cap', () => {
    expect(MAX_OFFER_AMOUNT_MINOR).toBe(9007199254740991);
  });

  it('converts to minor units', () => {
    expect(toMinorUnits(168000)).toBe(16800000);
    expect(toMinorUnits(12.34)).toBe(1234);
  });

  it.each([0, 168000, 1_000_000_000_000, MAX_OFFER_AMOUNT_MAJOR])('accepts %d', (major) => {
    expect(isOfferAmountTooLarge(major)).toBe(false);
  });

  it.each([1e23, 100_000_000_000_000, MAX_OFFER_AMOUNT_MAJOR + 1, Infinity, NaN])('rejects %d', (major) => {
    expect(isOfferAmountTooLarge(major)).toBe(true);
  });
});
