import { describe, expect, it } from 'vitest';
import {
  caretForSignificantChars,
  formatGroupedAmount,
  parseGroupedAmount,
  parsePastedAmount,
  significantCharsBefore,
} from './groupedAmount';

describe('parseGroupedAmount', () => {
  it.each([
    ['', ''],
    ['1 250 000', '1250000'],
    ['1250000', '1250000'],
    ['1 250,5', '1250.5'],
    ['1 250.50', '1250.50'],
    ['12,', '12.'],
    [',5', '0.5'],
    ['007', '7'],
    ['0', '0'],
    ['12,345', '12.34'],
    ['1,2,3', '1.23'],
    ['abc12x', '12'],
    ['-50', '50'],
  ])('%j → %j', (text, raw) => {
    expect(parseGroupedAmount(text)).toBe(raw);
  });

  it('round-trips to a number', () => {
    expect(Number(parseGroupedAmount('1 250 000,75'))).toBe(1250000.75);
  });
});

describe('parsePastedAmount', () => {
  it.each([
    // [pasted, locale decimal separator, expected]
    ['₺105.000,00', ',', '105000.00'],
    ['105.000,00 TL', ',', '105000.00'],
    ['$1,250.50', '.', '1250.50'],
    ['1.000.000', ',', '1000000'],
    ['1,000,000', '.', '1000000'],
    ['105.000', ',', '105000'],
    ['1,500', '.', '1500'],
    ['1,500', ',', '1.50'],
    ['1.5', ',', '1.5'],
    ['12,75', ',', '12.75'],
    ['€ 2 500,5', ',', '2500.5'],
    ['105000', ',', '105000'],
    ['', ',', ''],
    ['abc', ',', ''],
  ])('%j (decimal %j) → %j', (text, sep, raw) => {
    expect(parsePastedAmount(text, sep)).toBe(raw);
  });
});

describe('formatGroupedAmount', () => {
  it.each([
    ['', ','],
    ['5', ','],
    ['999', ','],
  ])('leaves %j short values alone', (raw, sep) => {
    expect(formatGroupedAmount(raw, sep)).toBe(raw);
  });

  it('groups every 3 digits with a space', () => {
    expect(formatGroupedAmount('1000', ',')).toBe('1 000');
    expect(formatGroupedAmount('1250000', ',')).toBe('1 250 000');
    expect(formatGroupedAmount('12345678', '.')).toBe('12 345 678');
  });

  it('uses the locale decimal separator and never groups the fraction', () => {
    expect(formatGroupedAmount('1250000.50', ',')).toBe('1 250 000,50');
    expect(formatGroupedAmount('1250000.5', '.')).toBe('1 250 000.5');
    expect(formatGroupedAmount('1000.', ',')).toBe('1 000,');
  });
});

describe('caret mapping', () => {
  it('keeps the caret after the same digit when spaces move', () => {
    // "1 000" + typed "5" at the end → "10 005"
    const formatted = formatGroupedAmount(parseGroupedAmount('1 0005'), ',');
    expect(formatted).toBe('10 005');
    expect(caretForSignificantChars(formatted, significantCharsBefore('1 0005', 6))).toBe(6);
  });

  it('keeps the caret in the middle after an insertion', () => {
    // "1 000" with "2" typed after the first "1" → "12 000", caret after "2"
    const typed = '12 000';
    const formatted = formatGroupedAmount(parseGroupedAmount(typed), ',');
    expect(formatted).toBe('12 000');
    expect(caretForSignificantChars(formatted, significantCharsBefore(typed, 2))).toBe(2);
  });

  it('puts the caret at the start for zero', () => {
    expect(caretForSignificantChars('1 000', 0)).toBe(0);
  });
});
