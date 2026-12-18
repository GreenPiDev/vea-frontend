import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import TextField from './FormField';

interface PasswordFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** What password managers go by: fill the saved one, or offer a new one. */
  autoComplete: 'current-password' | 'new-password';
  errorKey?: string | null;
  hint?: ReactNode;
  autoFocus?: boolean;
}

export default function PasswordField(props: PasswordFieldProps) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(false);
  return (
    <TextField
      {...props}
      type={shown ? 'text' : 'password'}
      maxLength={64}
      trailing={
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-pressed={shown}
          className="absolute inset-y-0 right-0 cursor-pointer px-3 text-xs font-medium text-brand-700 hover:text-brand-950"
        >
          {t(shown ? 'passwordHide' : 'passwordShow')}
        </button>
      }
    />
  );
}
