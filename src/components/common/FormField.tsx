import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

const INPUT =
  'w-full rounded-lg border bg-white px-3 py-2.5 text-base text-brand-950 outline-none transition-shadow focus:border-brand-600 focus:ring-2 focus:ring-brand-200 disabled:opacity-60';

interface FieldShellProps {
  id: string;
  label: string;
  /** i18n key. */
  errorKey?: string | null;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** Label + control + error (or hint). `${id}-error` is what the control's aria-describedby points at. */
export function FieldShell({ id, label, errorKey, hint, className = '', children }: FieldShellProps) {
  const { t } = useTranslation();
  return (
    <div className={`text-left ${className}`}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-brand-800">
        {label}
      </label>
      {children}
      {errorKey ? (
        <p id={`${id}-error`} className="mt-1 text-sm text-red-600">
          {t(errorKey)}
        </p>
      ) : (
        hint && <p className="mt-1 text-xs text-brand-600">{hint}</p>
      )}
    </div>
  );
}

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'id'> {
  label: string;
  value: string;
  onChange: (value: string) => void;
  errorKey?: string | null;
  hint?: ReactNode;
  /** Inside the input, at its right edge (e.g. show/hide password). */
  trailing?: ReactNode;
}

export default function TextField({ label, value, onChange, errorKey, hint, trailing, className, ...input }: TextFieldProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} errorKey={errorKey} hint={hint} className={className}>
      <div className="relative">
        <input
          {...input}
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={errorKey ? true : undefined}
          aria-describedby={errorKey ? `${id}-error` : undefined}
          className={`${INPUT} ${errorKey ? 'border-red-400' : 'border-brand-300'} ${trailing ? 'pr-20' : ''}`}
        />
        {trailing}
      </div>
    </FieldShell>
  );
}
