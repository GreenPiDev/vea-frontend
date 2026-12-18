import { describe, expect, it } from 'vitest';
import {
  caretAfterDigits,
  formatNationalNumber,
  formatPhoneForDisplay,
  isValidCountryCode,
  nationalNumberError,
  sanitizeCountryCode,
  sanitizeNationalNumber,
  toE164,
  splitE164,
} from './phone';

describe('country code', () => {
  it.each([
    ['90', '+90'],
    ['+90', '+90'],
    ['+ 4 4', '+44'],
    ['+1a', '+1'],
    ['+12345', '+123'],
    ['', '+'],
  ])('%p → %p', (input, expected) => {
    expect(sanitizeCountryCode(input)).toBe(expected);
  });

  it('accepts 1–3 digits, not starting with 0', () => {
    expect(['+90', '+1', '+353'].map(isValidCountryCode)).toEqual([true, true, true]);
    expect(['+', '+0', '+0090', '90'].map(isValidCountryCode)).toEqual([false, false, false, false]);
  });
});

describe('national number (Turkey)', () => {
  it('keeps digits only — spaces, dashes, letters are dropped', () => {
    expect(sanitizeNationalNumber('546 556-61a10', '+90')).toBe('5465566110');
  });

  it('drops the trunk 0 and stops at 10 digits', () => {
    expect(sanitizeNationalNumber('05465566110', '+90')).toBe('5465566110');
    expect(sanitizeNationalNumber('546556611099', '+90')).toBe('5465566110');
  });

  it.each([
    ['5', '5'],
    ['546', '546'],
    ['5465', '546 5'],
    ['546556', '546 556'],
    ['5465566', '546 556 6'],
    ['54655661', '546 556 61'],
    ['5465566110', '546 556 61 10'],
  ])('shows %s as %s while typing', (digits, shown) => {
    expect(formatNationalNumber(digits, '+90')).toBe(shown);
  });

  it('wants a complete mobile number', () => {
    expect(nationalNumberError('5465566110', '+90')).toBeNull();
    expect(nationalNumberError('546556611', '+90')).toBe('phoneErrorTurkishMobile');
    expect(nationalNumberError('2125556611', '+90')).toBe('phoneErrorTurkishMobile');
    expect(nationalNumberError('', '+90')).toBe('buyNowErrorRequired');
  });
});

describe('national number (elsewhere)', () => {
  it('keeps up to 12 digits, groups of 3, 6–12 digits valid', () => {
    expect(sanitizeNationalNumber('07700 900123', '+44')).toBe('07700900123');
    expect(formatNationalNumber('7700900123', '+44')).toBe('770 090 012 3');
    expect(nationalNumberError('7700900123', '+44')).toBeNull();
    expect(nationalNumberError('12345', '+44')).toBe('phoneErrorNumber');
  });

  it('flags a bad country code first', () => {
    expect(nationalNumberError('5465566110', '+')).toBe('phoneErrorCountryCode');
  });
});

describe('sending and showing', () => {
  it('sends E.164 and shows it grouped', () => {
    expect(toE164('+90', '5465566110')).toBe('+905465566110');
    expect(formatPhoneForDisplay('+905465566110')).toBe('+90 546 556 61 10');
    expect(formatPhoneForDisplay('+447700900123')).toBe('+447700900123');
  });
});

describe('caretAfterDigits', () => {
  it('lands right after the n-th digit, skipping the spaces', () => {
    const shown = '546 556 61 10';
    expect(caretAfterDigits(shown, 0)).toBe(0);
    expect(caretAfterDigits(shown, 3)).toBe(3);
    expect(caretAfterDigits(shown, 4)).toBe(5);
    expect(caretAfterDigits(shown, 10)).toBe(13);
    expect(caretAfterDigits(shown, 99)).toBe(13);
  });
});

describe('splitE164', () => {
  it('puts a saved number back into the two fields', () => {
    expect(splitE164('+905465566110')).toEqual({ countryCode: '+90', digits: '5465566110' });
    expect(splitE164('+14155550123')).toEqual({ countryCode: '+1', digits: '4155550123' });
    expect(splitE164('+994501234567')).toEqual({ countryCode: '+994', digits: '501234567' });
    expect(splitE164('+491511234567')).toEqual({ countryCode: '+49', digits: '1511234567' });
  });

  it('is null for a missing or malformed number', () => {
    expect(splitE164(null)).toBeNull();
    expect(splitE164('0546 556 61 10')).toBeNull();
  });
});
