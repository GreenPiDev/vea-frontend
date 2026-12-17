import { describe, expect, it } from 'vitest';
import { formatIban, isValidIban, normalizeIban } from './iban';

describe('iban', () => {
  it('normalizes and formats', () => {
    expect(normalizeIban(' tr33 0006 1005 1978 6457 8413 26 ')).toBe('TR330006100519786457841326');
    expect(formatIban('TR330006100519786457841326')).toBe('TR33 0006 1005 1978 6457 8413 26');
  });

  it.each(['TR330006100519786457841326', 'tr33 0006 1005 1978 6457 8413 26', 'GB82WEST12345698765432'])(
    'accepts %s',
    (iban) => expect(isValidIban(iban)).toBe(true),
  );

  it.each(['TR330006100519786457841327', 'TR330006100519786457841362', 'TR33000610051978645784132', '1234', ''])(
    'rejects %s',
    (iban) => expect(isValidIban(iban)).toBe(false),
  );
});
