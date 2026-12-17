import { useLayoutEffect, useRef, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { caretAfterDigits, formatNationalNumber, sanitizeCountryCode, sanitizeNationalNumber } from '../../lib/phone';

interface PhoneInputProps {
  id: string;
  /** "+90" — editable. */
  countryCode: string;
  /** Digits only ("5465566110"); shown grouped ("546 556 61 10"). */
  number: string;
  onCountryCodeChange: (code: string) => void;
  onNumberChange: (digits: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  describedBy?: string;
  className?: string;
}

/**
 * Country code + national number. Only digits get in (typed, pasted or
 * autofilled), and the number is grouped as it's typed; the caret stays
 * right after the digit just typed or deleted, even when a space appears or
 * goes away around it.
 */
export default function PhoneInput({
  id,
  countryCode,
  number,
  onCountryCodeChange,
  onNumberChange,
  invalid,
  disabled,
  describedBy,
  className = '',
}: PhoneInputProps) {
  const { t } = useTranslation();
  const numberRef = useRef<HTMLInputElement>(null);
  // Digits before the caret at the last edit — where to put it back after re-formatting.
  const pendingCaret = useRef<number | null>(null);
  const shown = formatNationalNumber(number, countryCode);

  useLayoutEffect(() => {
    const input = numberRef.current;
    if (pendingCaret.current === null || !input || document.activeElement !== input) return;
    const position = caretAfterDigits(shown, pendingCaret.current);
    input.setSelectionRange(position, position);
    pendingCaret.current = null;
  }, [shown]);

  function handleNumberChange(e: ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    const caret = e.target.selectionStart ?? raw.length;
    const digits = sanitizeNationalNumber(raw, countryCode);
    // Digits left of the caret, minus a dropped trunk 0 (Turkey) — capped at what was kept.
    const before = sanitizeNationalNumber(raw.slice(0, caret), countryCode).length;
    pendingCaret.current = Math.min(before, digits.length);
    onNumberChange(digits);
  }

  const field =
    'rounded-lg border bg-white px-3 py-2.5 text-base text-brand-950 outline-none transition-shadow focus:border-brand-600 focus:ring-2 focus:ring-brand-200';
  const border = invalid ? 'border-red-400' : 'border-brand-300';

  return (
    <div className={`flex gap-2 ${className}`}>
      <input
        aria-label={t('phoneCountryCode')}
        value={countryCode}
        onChange={(e) => onCountryCodeChange(sanitizeCountryCode(e.target.value))}
        inputMode="tel"
        autoComplete="tel-country-code"
        maxLength={4}
        disabled={disabled}
        className={`${field} ${border} w-20 shrink-0 text-center tabular-nums`}
      />
      <input
        id={id}
        ref={numberRef}
        value={shown}
        onChange={handleNumberChange}
        inputMode="numeric"
        autoComplete="tel-national"
        placeholder={countryCode === '+90' ? '5xx xxx xx xx' : undefined}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={describedBy}
        disabled={disabled}
        className={`${field} ${border} min-w-0 flex-1 tabular-nums`}
      />
    </div>
  );
}
