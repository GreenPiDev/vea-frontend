import { useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  useForgotPassword,
  useLogin,
  useRegister,
  useRequestCode,
  useResetPassword,
  useVerifyCode,
  useVerifyRegistration,
  type CodeSent,
  type SignedIn,
} from '../../lib/api/domains/auth';
import { useAuth } from '../../lib/auth/AuthContext';
import { getDeviceId } from '../../lib/auth/deviceId';
import { apiErrorCode, authErrorKey, newPasswordError } from '../../lib/authForms';
import { nationalNumberError, toE164, toPhoneValue } from '../../lib/phone';
import TextField from '../common/FormField';
import PasswordField from '../common/PasswordField';
import PhoneField from '../common/PhoneField';
import CodeStep from './CodeStep';

/** "…-code": the code was sent and is being typed. */
type Step = 'login' | 'email-code' | 'email-code-code' | 'forgot' | 'forgot-code' | 'register' | 'register-code';

const TITLES: Record<Step, string> = {
  login: 'authLoginTitle',
  'email-code': 'authEmailCodeTitle',
  'email-code-code': 'authEmailCodeTitle',
  forgot: 'authForgotTitle',
  'forgot-code': 'authForgotTitle',
  register: 'authRegisterTitle',
  'register-code': 'authVerifyEmailTitle',
};

interface LoginProps {
  onSuccess?: () => void;
  /** Focus the email field on mount. Off where the form is secondary content (e.g. inside the artwork
   *  card), since on a phone a focused field immediately pops the keyboard over everything. */
  autoFocusEmail?: boolean;
}

/**
 * Every way into an account, in one card: password, one-time e-mail code,
 * forgotten password, sign-up. It's shown in place (header overlay, artwork
 * card, payment result), so whoever signs in — or signs up — stays exactly
 * where they were.
 */
export default function Login({ onSuccess, autoFocusEmail = true }: LoginProps) {
  const { t } = useTranslation();
  const { login } = useAuth();
  const [step, setStep] = useState<Step>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState(() => toPhoneValue());
  const [kvkk, setKvkk] = useState(false);
  const [agreement, setAgreement] = useState(false);
  const [accuracy, setAccuracy] = useState(false);
  const [registrationId, setRegistrationId] = useState('');
  const [code, setCode] = useState('');
  const [sentAt, setSentAt] = useState(0);
  const [devCode, setDevCode] = useState<string>();
  // Field errors appear on submit, not while the form is still being filled in.
  const [showErrors, setShowErrors] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const passwordLogin = useLogin();
  const register = useRegister();
  const verifyRegistration = useVerifyRegistration();
  const requestCode = useRequestCode();
  const verifyCode = useVerifyCode();
  const forgotPassword = useForgotPassword();
  const resetPassword = useResetPassword();
  const busy = [passwordLogin, register, verifyRegistration, requestCode, verifyCode, forgotPassword, resetPassword].some(
    (m) => m.isPending,
  );

  function go(next: Step) {
    setStep(next);
    setError(null);
    setShowErrors(false);
    setCode('');
    // The e-mail is kept (it's the same person); a password typed for one purpose isn't.
    setPassword('');
  }

  const context = () => ({ remember, deviceId: getDeviceId() });

  const signedIn = {
    onSuccess: ({ accessToken, user }: SignedIn) => {
      login(accessToken, user, remember);
      toast.success(t(step === 'register-code' ? 'toastRegisterSuccess' : 'toastLoginSuccess'));
      onSuccess?.();
    },
    onError: setError,
  };

  function codeSent(next: Step) {
    return {
      onSuccess: (sent: CodeSent) => {
        setSentAt(Date.now());
        setDevCode(sent.devCode);
        setCode('');
        setError(null);
        setShowErrors(false);
        setStep(next);
      },
      onError: setError,
    };
  }

  const passwordError = newPasswordError(password);
  const phoneError = nationalNumberError(phone.digits, phone.countryCode);

  function sendRegistration() {
    register.mutate(
      {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email,
        phone: toE164(phone.countryCode, phone.digits),
        password,
        kvkkAccepted: kvkk,
        agreementAccepted: agreement,
        accuracyConfirmed: accuracy,
      },
      {
        ...codeSent('register-code'),
        onSuccess: (sent) => {
          setRegistrationId(sent.registrationId);
          codeSent('register-code').onSuccess(sent);
        },
      },
    );
  }

  function sendCode() {
    if (step === 'register-code') sendRegistration();
    else if (step === 'forgot' || step === 'forgot-code') forgotPassword.mutate({ email }, codeSent('forgot-code'));
    else requestCode.mutate({ email }, codeSent('email-code-code'));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    switch (step) {
      case 'login':
        return passwordLogin.mutate({ email, password, ...context() }, signedIn);
      case 'email-code':
      case 'forgot':
        return sendCode();
      case 'email-code-code':
        return verifyCode.mutate({ email, code, ...context() }, signedIn);
      case 'forgot-code':
        setShowErrors(true);
        if (!passwordError) resetPassword.mutate({ email, code, password, ...context() }, signedIn);
        return;
      case 'register':
        setShowErrors(true);
        if (firstName.trim() && lastName.trim() && !phoneError && !passwordError && kvkk && agreement && accuracy) sendRegistration();
        return;
      case 'register-code':
        return verifyRegistration.mutate({ registrationId, code, ...context() }, signedIn);
    }
  }

  const onCodeStep = step.endsWith('-code') && step !== 'email-code';
  const errorCode = apiErrorCode(error);
  const codeError = errorCode === 'INVALID_CODE' ? authErrorKey(error) : null;
  const required = (value: string) => (showErrors && !value.trim() ? 'buyNowErrorRequired' : null);

  const submitLabel: Record<Step, string> = {
    login: 'authLogin',
    'email-code': 'authSendCode',
    'email-code-code': 'authLogin',
    forgot: 'authSendCode',
    'forgot-code': 'authResetSubmit',
    register: 'authRegisterSubmit',
    'register-code': 'authVerifySubmit',
  };

  const link = (label: string, next: Step) => (
    <button
      type="button"
      onClick={() => go(next)}
      className="cursor-pointer text-sm font-medium text-brand-800 underline underline-offset-2 hover:text-brand-950"
    >
      {t(label)}
    </button>
  );

  const emailField = (
    <TextField
      label={t('authEmailLabel')}
      type="email"
      required
      autoFocus={autoFocusEmail}
      autoComplete="email"
      placeholder={t('authEmailPlaceholder')}
      value={email}
      onChange={setEmail}
    />
  );
  const newPasswordField = (
    <PasswordField
      label={t(step === 'register' ? 'authPasswordLabel' : 'authNewPasswordLabel')}
      autoComplete="new-password"
      value={password}
      onChange={setPassword}
      errorKey={showErrors ? passwordError : null}
      hint={t('authPasswordHint')}
    />
  );

  return (
    <div className="w-full max-w-md rounded-lg bg-brand-50 p-6 shadow-sm sm:p-8">
      <h1 className="text-center text-2xl font-semibold text-brand-900">{t(TITLES[step])}</h1>
      {onCodeStep && (
        <p className="mt-1 text-center text-sm text-brand-600">{t('authSubtitleCode', { email: email.trim() })}</p>
      )}
      {(step === 'email-code' || step === 'forgot') && (
        <p className="mt-1 text-center text-sm text-brand-600">
          {t(step === 'forgot' ? 'authForgotIntro' : 'authEmailCodeIntro')}
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        {step === 'register' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              label={t('buyNowName')}
              autoComplete="given-name"
              maxLength={60}
              value={firstName}
              onChange={setFirstName}
              errorKey={required(firstName)}
            />
            <TextField
              label={t('buyNowSurname')}
              autoComplete="family-name"
              maxLength={60}
              value={lastName}
              onChange={setLastName}
              errorKey={required(lastName)}
            />
          </div>
        )}
        {!onCodeStep && emailField}
        {step === 'register' && (
          <PhoneField
            label={t('buyNowPhone')}
            value={phone}
            onChange={setPhone}
            errorKey={showErrors ? phoneError : null}
          />
        )}
        {step === 'login' && (
          <PasswordField
            label={t('authPasswordLabel')}
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
          />
        )}
        {step === 'register' && newPasswordField}

        {step === 'register' && (
          <div className="flex flex-col gap-3">
            <Checkbox checked={kvkk} onChange={setKvkk} errorKey={showErrors && !kvkk ? 'authErrorConsent' : null}>
              <a href="/legal/kvkk" target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2">
                {t('authKvkkLink')}
              </a>
              {t('authKvkkText')}
            </Checkbox>
            <Checkbox
              checked={agreement}
              onChange={setAgreement}
              errorKey={showErrors && !agreement ? 'authErrorConsent' : null}
            >
              <a
                href="/Sanal_Sergi_Kullanici_Sozlesmesi.pdf"
                target="_blank"
                rel="noreferrer"
                className="font-medium underline underline-offset-2"
              >
                {t('authAgreementLink')}
              </a>
              {t('authAgreementText')}
            </Checkbox>
            <Checkbox
              checked={accuracy}
              onChange={setAccuracy}
              errorKey={showErrors && !accuracy ? 'authErrorConsent' : null}
            >
              {t('authAccuracyText')}
            </Checkbox>
          </div>
        )}

        {onCodeStep && (
          <CodeStep
            code={code}
            onCodeChange={setCode}
            errorKey={codeError}
            sentAt={sentAt}
            onResend={sendCode}
            resending={busy}
            devCode={devCode}
          >
            {step === 'forgot-code' && newPasswordField}
          </CodeStep>
        )}

        {step !== 'email-code' && step !== 'forgot' && step !== 'register' && (
          <div className="flex items-center justify-between gap-3">
            <Checkbox checked={remember} onChange={setRemember}>
              {t('authRemember')}
            </Checkbox>
            {step === 'login' && link('authForgotLink', 'forgot')}
          </div>
        )}

        {error != null && !codeError && (
          <p role="alert" className="text-sm font-medium text-red-700">
            {t(authErrorKey(error))}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || (onCodeStep && code.length !== 6) || (step === 'login' && !password)}
          className="w-full cursor-pointer rounded-lg bg-brand-900 px-3 py-3 text-base font-medium text-brand-50 hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {t(busy ? 'authPleaseWait' : submitLabel[step])}
        </button>
      </form>

      <div className="mt-5 flex flex-col items-center gap-3 border-t border-brand-200 pt-5">
        {step === 'login' ? (
          <>
            {link('authEmailCodeLink', 'email-code')}
            <p className="text-sm text-brand-700">
              {t('authNoAccountYet')} {link('authRegisterLink', 'register')}
            </p>
          </>
        ) : step === 'register' ? (
          <p className="text-sm text-brand-700">
            {t('authHaveAccount')} {link('authLogin', 'login')}
          </p>
        ) : step === 'register-code' ? (
          link('authEditRegistration', 'register')
        ) : (
          <>
            {link('authBackToLogin', 'login')}
            {errorCode === 'NO_ACCOUNT' && link('authRegisterLink', 'register')}
          </>
        )}
      </div>
    </div>
  );
}

function Checkbox({
  checked,
  onChange,
  errorKey,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  errorKey?: string | null;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="text-left">
      <label className="flex cursor-pointer items-start gap-2.5 text-sm text-brand-800">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={errorKey ? true : undefined}
          className="mt-0.5 h-4 w-4 shrink-0 accent-brand-800"
        />
        <span>{children}</span>
      </label>
      {errorKey && <p className="mt-1 text-sm text-red-600">{t(errorKey)}</p>}
    </div>
  );
}
