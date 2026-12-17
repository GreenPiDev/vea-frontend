// Mirrors vea-api's src/common/iban.ts (ISO 13616 shape + mod-97 check
// digits) so a mistyped IBAN is caught in the form, before the request.

/** "tr33 0006 1005 1978 6457 8413 26" → "TR330006100519786457841326". */
export function normalizeIban(input: string): string {
  return input.replace(/\s+/g, '').toUpperCase();
}

/** "TR330006100519786457841326" → "TR33 0006 1005 1978 6457 8413 26" — for reading and copying. */
export function formatIban(input: string): string {
  return normalizeIban(input).replace(/(.{4})(?=.)/g, '$1 ');
}

const IBAN_LENGTHS: Record<string, number> = { TR: 26 };

export function isValidIban(input: string): boolean {
  const iban = normalizeIban(input);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  const expected = IBAN_LENGTHS[iban.slice(0, 2)];
  if (expected && iban.length !== expected) return false;
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  let remainder = 0;
  for (const ch of rearranged) {
    const value = ch >= 'A' ? String(ch.charCodeAt(0) - 55) : ch;
    for (const digit of value) remainder = (remainder * 10 + Number(digit)) % 97;
  }
  return remainder === 1;
}
