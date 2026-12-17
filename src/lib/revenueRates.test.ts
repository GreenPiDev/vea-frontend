import { describe, expect, it } from 'vitest';
import { amountToMinor, bpsToPercent, decimalSeparatorOf, formatBps, minorToAmount, normalizeDecimalInput, percentToBps } from './revenueRates';

describe('percentToBps', () => {
  it('reads whole and decimal percentages with a comma or a dot', () => {
    expect(percentToBps('80')).toBe(8000);
    expect(percentToBps('4,29')).toBe(429);
    expect(percentToBps('4.29')).toBe(429);
    expect(percentToBps('4,5')).toBe(450);
    expect(percentToBps(' 0 ')).toBe(0);
    expect(percentToBps('100')).toBe(10_000);
  });

  it('refuses anything else', () => {
    expect(percentToBps('')).toBeNull();
    expect(percentToBps('100,01')).toBeNull();
    expect(percentToBps('4,291')).toBeNull();
    expect(percentToBps('-1')).toBeNull();
    expect(percentToBps('%5')).toBeNull();
    expect(percentToBps('1e2')).toBeNull();
  });
});

describe('bpsToPercent', () => {
  it('writes basis points back without trailing zeros', () => {
    expect(bpsToPercent(8000, ',')).toBe('80');
    expect(bpsToPercent(429, ',')).toBe('4,29');
    expect(bpsToPercent(450, '.')).toBe('4.5');
    expect(bpsToPercent(5, ',')).toBe('0,05');
  });

  it('round-trips', () => {
    for (const bps of [0, 1, 99, 429, 2500, 8500, 10_000]) {
      expect(percentToBps(bpsToPercent(bps, ','))).toBe(bps);
    }
  });
});

describe('amountToMinor / minorToAmount', () => {
  it('reads and writes fixed fees in minor units', () => {
    expect(amountToMinor('0,25')).toBe(25);
    expect(amountToMinor('0.2')).toBe(20);
    expect(amountToMinor('1')).toBe(100);
    expect(amountToMinor('1000')).toBe(100_000);
    expect(amountToMinor('1000,01')).toBeNull();
    expect(amountToMinor('abc')).toBeNull();
    expect(minorToAmount(25, ',')).toBe('0,25');
    expect(minorToAmount(100, '.')).toBe('1.00');
  });
});

describe('locale helpers', () => {
  it('knows the decimal separator and formats rates as percentages', () => {
    expect(decimalSeparatorOf('tr-TR')).toBe(',');
    expect(decimalSeparatorOf('en-US')).toBe('.');
    expect(formatBps(429, 'en-US')).toBe('4.29%');
    expect(formatBps(8000, 'en-US')).toBe('80%');
  });
});

describe('normalizeDecimalInput', () => {
  it('shows either separator as the locale one', () => {
    expect(normalizeDecimalInput('4.29', ',')).toBe('4,29');
    expect(normalizeDecimalInput('4,29', ',')).toBe('4,29');
    expect(normalizeDecimalInput('4,29', '.')).toBe('4.29');
    expect(normalizeDecimalInput('80', ',')).toBe('80');
  });

  it('keeps the value parseable', () => {
    expect(percentToBps(normalizeDecimalInput('4.29', ','))).toBe(429);
    expect(amountToMinor(normalizeDecimalInput('0.25', ','))).toBe(25);
  });
});
