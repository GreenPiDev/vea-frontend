// Inputs of the "Gelir Dağılımı" rate form. vea-api keeps percentages as
// basis points (8000 = 80 %) and fixed fees as minor units (25 = 0,25 TL);
// the form shows and takes them as people write them, with a comma or a dot.

/** "4,29" / "4.29" / "80" → basis points; null if not a 0–100 % value with ≤ 2 decimals. */
export function percentToBps(input: string): number | null {
  const match = /^(\d{1,3})(?:[.,](\d{1,2}))?$/.exec(input.trim());
  if (!match) return null;
  const bps = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return bps <= 10_000 ? bps : null;
}

/** 429 → "4,29" (tr) / "4.29" (en); trailing zeros dropped ("80", "4,5"). */
export function bpsToPercent(bps: number, decimalSeparator: string): string {
  const whole = Math.floor(bps / 100);
  const fraction = String(bps % 100).padStart(2, '0').replace(/0+$/, '');
  return fraction ? `${whole}${decimalSeparator}${fraction}` : String(whole);
}

/** "0,25" → 25 (minor units); null if not a non-negative amount with ≤ 2 decimals, ≤ 1.000. */
export function amountToMinor(input: string): number | null {
  const match = /^(\d{1,4})(?:[.,](\d{1,2}))?$/.exec(input.trim());
  if (!match) return null;
  const minor = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return minor <= 100_000 ? minor : null;
}

/** Shows a typed "." or "," as the locale's own separator ("4.29" → "4,29" in tr), so the field reads one way. */
export function normalizeDecimalInput(input: string, decimalSeparator: string): string {
  return input.replace(/[.,]/g, decimalSeparator);
}

/** 25 → "0,25". */
export function minorToAmount(minor: number, decimalSeparator: string): string {
  return `${Math.floor(minor / 100)}${decimalSeparator}${String(minor % 100).padStart(2, '0')}`;
}

/** The decimal separator of a locale ("," for tr-TR, "." for en-US). */
export function decimalSeparatorOf(locale: string): string {
  return new Intl.NumberFormat(locale).formatToParts(1.5).find((p) => p.type === 'decimal')?.value ?? '.';
}

/** "%4,29" style label for a basis-point rate, in the current locale. */
export function formatBps(bps: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 2 }).format(bps / 10_000);
}
