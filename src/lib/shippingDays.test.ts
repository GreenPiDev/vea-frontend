import { describe, expect, it } from 'vitest';
import { isValidShippingDaysInput, MAX_SHIPPING_DAYS, MIN_SHIPPING_DAYS } from './shippingDays';

describe('isValidShippingDaysInput', () => {
  it('accepts whole business days within the limits', () => {
    expect(isValidShippingDaysInput(String(MIN_SHIPPING_DAYS))).toBe(true);
    expect(isValidShippingDaysInput(' 3 ')).toBe(true);
    expect(isValidShippingDaysInput(String(MAX_SHIPPING_DAYS))).toBe(true);
  });

  it('refuses empty, fractional and out-of-range values', () => {
    expect(isValidShippingDaysInput('')).toBe(false);
    expect(isValidShippingDaysInput('2.5')).toBe(false);
    expect(isValidShippingDaysInput('0')).toBe(false);
    expect(isValidShippingDaysInput(String(MAX_SHIPPING_DAYS + 1))).toBe(false);
    expect(isValidShippingDaysInput('abc')).toBe(false);
  });
});
