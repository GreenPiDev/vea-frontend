import { useId } from 'react';
import PhoneInput from './PhoneInput';
import { FieldShell } from './FormField';
import { sanitizeNationalNumber, type PhoneValue } from '../../lib/phone';

interface PhoneFieldProps {
  label: string;
  value: PhoneValue;
  onChange: (value: PhoneValue) => void;
  errorKey?: string | null;
  className?: string;
}

/** Labelled PhoneInput; the number is re-fitted when the country code changes (+90: 10 digits, no leading 0). */
export default function PhoneField({ label, value, onChange, errorKey, className }: PhoneFieldProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} errorKey={errorKey} className={className}>
      <PhoneInput
        id={id}
        countryCode={value.countryCode}
        number={value.digits}
        onCountryCodeChange={(countryCode) =>
          onChange({ countryCode, digits: sanitizeNationalNumber(value.digits, countryCode) })
        }
        onNumberChange={(digits) => onChange({ ...value, digits })}
        invalid={!!errorKey}
        describedBy={errorKey ? `${id}-error` : undefined}
      />
    </FieldShell>
  );
}
