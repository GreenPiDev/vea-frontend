/**
 * Money input with digit grouping: the visitor sees "1 250 000,50" while the
 * form keeps a plain "1250000.50" (what `Number()` understands).
 *
 * The group separator is always a space (regardless of locale) so it can never
 * be mistaken for the decimal separator — both "." and "," typed by the user
 * are accepted as the decimal point.
 */

const MAX_DECIMALS = 2;

/** Normalises whatever is in the input into a plain amount string ("1250000.5", "12.", ""). */
export function parseGroupedAmount(text: string): string {
  let integer = '';
  let fraction = '';
  let seenDecimal = false;
  for (const ch of text) {
    if (ch >= '0' && ch <= '9') {
      if (seenDecimal) {
        if (fraction.length < MAX_DECIMALS) fraction += ch;
      } else {
        integer += ch;
      }
    } else if ((ch === '.' || ch === ',') && !seenDecimal) {
      seenDecimal = true;
    }
  }
  integer = integer.replace(/^0+(?=\d)/, '');
  if (seenDecimal && integer === '') integer = '0';
  return seenDecimal ? `${integer}.${fraction}` : integer;
}

/**
 * Pasted text → plain amount string. Unlike typing (where the input groups
 * with spaces, so any "." / "," is the decimal point), pasted text is usually
 * a formatted amount ("₺105.000,00", "$1,250.50", "1.000.000"), so group
 * separators have to be told apart from the decimal one:
 * - both "." and "," present → the last one is the decimal point;
 * - one kind, several times → all are group separators;
 * - one kind, once, followed by exactly 3 digits and not the locale's decimal
 *   separator → a group separator ("105.000" in Turkish = 105000);
 * - otherwise it's the decimal point.
 */
export function parsePastedAmount(text: string, localeDecimalSeparator: string): string {
  const cleaned = text.replace(/[^\d.,]/g, '');
  const seps = [...cleaned].filter((ch) => ch === '.' || ch === ',');
  if (seps.length === 0) return parseGroupedAmount(cleaned);

  const kinds = new Set(seps);
  let decimalIndex = -1;
  if (kinds.size === 2) {
    decimalIndex = Math.max(cleaned.lastIndexOf('.'), cleaned.lastIndexOf(','));
  } else if (seps.length === 1) {
    const index = cleaned.search(/[.,]/);
    const digitsAfter = cleaned.length - index - 1;
    const isGroup = digitsAfter === 3 && cleaned[index] !== localeDecimalSeparator;
    if (!isGroup) decimalIndex = index;
  }

  let normalized = '';
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch >= '0' && ch <= '9') normalized += ch;
    else if (i === decimalIndex) normalized += '.';
  }
  return parseGroupedAmount(normalized);
}

/** Plain amount string → display text with a space every 3 integer digits. */
export function formatGroupedAmount(raw: string, decimalSeparator: string): string {
  if (raw === '') return '';
  const [integer, fraction] = raw.split('.');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return fraction === undefined ? grouped : `${grouped}${decimalSeparator}${fraction}`;
}

/** How many "meaningful" characters (digits / decimal point) sit before `caret` in `text`. */
export function significantCharsBefore(text: string, caret: number): number {
  let count = 0;
  for (let i = 0; i < caret && i < text.length; i++) {
    if (text[i] !== ' ') count++;
  }
  return count;
}

/** Caret index in the formatted text that keeps `significant` meaningful characters before it. */
export function caretForSignificantChars(formatted: string, significant: number): number {
  if (significant <= 0) return 0;
  let count = 0;
  for (let i = 0; i < formatted.length; i++) {
    if (formatted[i] !== ' ') count++;
    if (count === significant) return i + 1;
  }
  return formatted.length;
}
