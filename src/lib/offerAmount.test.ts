import { describe, expect, it } from 'vitest';
import {
  isOfferAmountTooLarge,
  MAX_OFFER_AMOUNT_MAJOR,
  MAX_OFFER_AMOUNT_MINOR,
  minimumOfferAmountMinor,
  toMinorUnits,
} from './offerAmount';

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

describe('minimumOfferAmountMinor', () => {
  it('is null without a discount limit', () => {
    expect(minimumOfferAmountMinor(100_000, null)).toBeNull();
  });

  it('matches the backend formula (rounds up to the next minor unit)', () => {
    expect(minimumOfferAmountMinor(100_000, 20)).toBe(80_000);
    expect(minimumOfferAmountMinor(100_000, 0)).toBe(100_000);
    expect(minimumOfferAmountMinor(999, 20)).toBe(800); // 799.2 → 800
    expect(minimumOfferAmountMinor(100_000, 100)).toBe(0);
  });

  it('does not drift through float error', () => {
    // 100 × (1 − 0.45) is 55.00000000000001 in floats — ⌈⌉ of that is 56.
    expect(minimumOfferAmountMinor(100, 45)).toBe(55);
  });
});
