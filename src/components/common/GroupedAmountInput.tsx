import { useLayoutEffect, useMemo, useRef, type InputHTMLAttributes } from 'react';
import { currentIntlLocale } from '../../lib/i18n';
import {
  caretForSignificantChars,
  formatGroupedAmount,
  parseGroupedAmount,
  significantCharsBefore,
} from '../../lib/groupedAmount';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  /** Plain amount string ("1250000.5") — what `Number()` parses. */
  value: string;
  onValueChange: (raw: string) => void;
};

function localeDecimalSeparator(): string {
  return (
    new Intl.NumberFormat(currentIntlLocale()).formatToParts(1.1).find((p) => p.type === 'decimal')?.value ??
    '.'
  );
}

/**
 * Text input for money amounts that shows a space every 3 digits ("1 250 000").
 * `type="text"` + `inputMode="decimal"` because a number input can't hold spaces.
 */
export default function GroupedAmountInput({ value, onValueChange, ...rest }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingCaret = useRef<number | null>(null);
  const decimalSeparator = useMemo(localeDecimalSeparator, []);
  const display = formatGroupedAmount(value, decimalSeparator);

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (el && pendingCaret.current != null && document.activeElement === el) {
      el.setSelectionRange(pendingCaret.current, pendingCaret.current);
    }
    pendingCaret.current = null;
  });

  return (
    <input
      {...rest}
      ref={inputRef}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={display}
      onChange={(e) => {
        const text = e.target.value;
        const caret = e.target.selectionStart ?? text.length;
        const raw = parseGroupedAmount(text);
        const significant = significantCharsBefore(text, caret);
        pendingCaret.current = caretForSignificantChars(formatGroupedAmount(raw, decimalSeparator), significant);
        onValueChange(raw);
      }}
    />
  );
}
