// Phone entry for the payment forms: a country code (default +90, editable)
// and the national number, digits only, shown grouped as it's typed
// ("546 556 61 10"). Sent as E.164 ("+905465566110"), which vea-api's
// BuyNowDto accepts.

export const DEFAULT_COUNTRY_CODE = '+90';
const TURKEY = '+90';

/** "90", "+ 90", "+9a0" → "+90": a plus and up to 3 digits. */
export function sanitizeCountryCode(input: string): string {
  return `+${input.replace(/\D/g, '').slice(0, 3)}`;
}

export function isValidCountryCode(code: string): boolean {
  return /^\+[1-9]\d{0,2}$/.test(code);
}

/**
 * What the number field keeps from any input — typed, pasted, autofilled:
 * digits only; for Turkey without the trunk 0 ("0546…" → "546…") and at most
 * 10 digits, elsewhere at most 12.
 */
export function sanitizeNationalNumber(input: string, countryCode: string): string {
  const digits = input.replace(/\D/g, '');
  if (countryCode === TURKEY) return digits.replace(/^0+/, '').slice(0, 10);
  return digits.slice(0, 12);
}

/** "5465566110" → "546 556 61 10" for Turkey; groups of 3 elsewhere. Works on a partly typed number too. */
export function formatNationalNumber(digits: string, countryCode: string): string {
  if (countryCode === TURKEY) {
    return [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6, 8), digits.slice(8, 10)].filter(Boolean).join(' ');
  }
  return digits.replace(/(\d{3})(?=\d)/g, '$1 ');
}

/** i18n error key, or null when the number is complete. Turkey: a 10-digit mobile number (5xx). */
export function nationalNumberError(digits: string, countryCode: string): string | null {
  if (!isValidCountryCode(countryCode)) return 'phoneErrorCountryCode';
  if (digits.length === 0) return 'buyNowErrorRequired';
  if (countryCode === TURKEY) return /^5\d{9}$/.test(digits) ? null : 'phoneErrorTurkishMobile';
  return /^\d{6,12}$/.test(digits) ? null : 'phoneErrorNumber';
}

/** "+90" + "5465566110" → "+905465566110". */
export function toE164(countryCode: string, digits: string): string {
  return `${countryCode}${digits}`;
}

export interface PhoneValue {
  countryCode: string;
  digits: string;
}

// Calling codes are 1 (+1, +7), 3 (these prefixes) or 2 digits long.
const E164 = /^\+(1|7|(?:2[1-689]|3[578]|42|5[09]|6[789]|8[0578]|9[679])\d|\d{2})(\d+)$/;

/** "+905465566110" → the form's two fields, to prefill it from a saved number. Null if it isn't E.164. */
export function splitE164(phone: string | null | undefined): PhoneValue | null {
  const match = E164.exec(phone ?? '');
  return match && { countryCode: `+${match[1]}`, digits: match[2] };
}

/** The same, with an empty +90 field when there's no number yet. */
export function toPhoneValue(phone?: string | null): PhoneValue {
  return splitE164(phone) ?? { countryCode: DEFAULT_COUNTRY_CODE, digits: '' };
}

/** "+905465566110" → "+90 546 556 61 10" for reading; anything else unchanged. */
export function formatPhoneForDisplay(phone: string): string {
  const turkish = /^\+90(5\d{9})$/.exec(phone);
  return turkish ? `${TURKEY} ${formatNationalNumber(turkish[1], TURKEY)}` : phone;
}

/**
 * Where the caret goes after re-formatting: right after the `digitCount`-th
 * digit, so typing or deleting in the middle doesn't throw it to the end
 * when a space is added or removed.
 */
export function caretAfterDigits(formatted: string, digitCount: number): number {
  if (digitCount <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < formatted.length; i++) {
    if (/\d/.test(formatted[i])) seen += 1;
    if (seen === digitCount) return i + 1;
  }
  return formatted.length;
}
