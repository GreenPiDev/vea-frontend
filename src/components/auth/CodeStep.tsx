import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import TextField from '../common/FormField';

interface CodeStepProps {
  code: string;
  onCodeChange: (code: string) => void;
  errorKey?: string | null;
  /** When the last code went out (ms) — "send again" opens RESEND_SECONDS later. */
  sentAt: number;
  onResend: () => void;
  resending: boolean;
  /** Local development only (vea-api AUTH_ECHO_CODES). */
  devCode?: string;
  children?: ReactNode;
}

// vea-api's RESEND_COOLDOWN_SECONDS.
const RESEND_SECONDS = 60;

/** The 6-digit code field with its "send again" countdown — sign-in, sign-up and password reset all use it. */
export default function CodeStep({
  code,
  onCodeChange,
  errorKey,
  sentAt,
  onResend,
  resending,
  devCode,
  children,
}: CodeStepProps) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const wait = Math.min(RESEND_SECONDS, Math.ceil((sentAt + RESEND_SECONDS * 1000 - now) / 1000));

  return (
    <>
      <TextField
        label={t('authCodePlaceholder')}
        value={code}
        onChange={(value) => onCodeChange(value.replace(/\D/g, '').slice(0, 6))}
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        errorKey={errorKey}
        hint={t('authCodeHint')}
      />
      {devCode && <p className="text-xs text-brand-500">{t('authDevCodeHint', { code: devCode })}</p>}
      {children}
      <button
        type="button"
        onClick={onResend}
        disabled={wait > 0 || resending}
        className="order-last cursor-pointer text-sm text-brand-700 underline underline-offset-2 disabled:cursor-default disabled:no-underline disabled:opacity-70"
      >
        {wait > 0 ? t('authResendIn', { seconds: wait }) : t('authResend')}
      </button>
    </>
  );
}
