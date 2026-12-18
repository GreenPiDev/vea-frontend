import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useChangePassword, useLogoutOthers, useUpdateProfile } from '../../../lib/api/domains/account';
import type { ApiUser } from '../../../lib/api/domains/auth';
import { useAuth } from '../../../lib/auth/AuthContext';
import { authErrorKey, newPasswordError } from '../../../lib/authForms';
import { nationalNumberError, toE164, toPhoneValue } from '../../../lib/phone';
import TextField from '../../common/FormField';
import PasswordField from '../../common/PasswordField';
import PhoneField from '../../common/PhoneField';
import ProfileCard from '../ProfileCard';
import AddressBook from './AddressBook';

const button =
  'self-start cursor-pointer rounded-md bg-brand-700 px-3 py-2 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-50';
// The shared fields are styled for a light surface; ProfileCard is dark.
const lightForm = 'flex flex-col gap-4 rounded-lg bg-brand-50 p-4';

/** "Hesabım" — the same page in every role's panel. */
export default function AccountSettings() {
  const { t } = useTranslation();
  const { user } = useAuth();
  if (!user) return null;
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold text-white">{t('accountTitle')}</h2>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <ProfileForm user={user} />
        <PasswordForm user={user} />
      </div>
      {/* SUPERADMIN can't buy (vea-api), so has nowhere to have anything sent. */}
      {user.role !== 'SUPERADMIN' && <AddressBook />}
    </div>
  );
}

function ProfileForm({ user }: { user: ApiUser }) {
  const { t } = useTranslation();
  const update = useUpdateProfile();
  const [firstName, setFirstName] = useState(user.firstName ?? '');
  const [lastName, setLastName] = useState(user.lastName ?? '');
  const [phone, setPhone] = useState(() => toPhoneValue(user.phone));
  const [showErrors, setShowErrors] = useState(false);
  const phoneError = nationalNumberError(phone.digits, phone.countryCode);
  const required = (value: string) => (showErrors && !value.trim() ? 'buyNowErrorRequired' : null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setShowErrors(true);
    if (!firstName.trim() || !lastName.trim() || phoneError) return;
    update.mutate({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      phone: toE164(phone.countryCode, phone.digits),
    });
  }

  return (
    <ProfileCard title={t('accountProfileTitle')}>
      <form onSubmit={handleSubmit} noValidate className={lightForm}>
        <TextField label={t('authEmailLabel')} value={user.email} onChange={() => {}} disabled />
        <div className="grid gap-4 sm:grid-cols-2">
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
        <PhoneField
          label={t('buyNowPhone')}
          value={phone}
          onChange={setPhone}
          errorKey={showErrors ? phoneError : null}
        />
        <button type="submit" disabled={update.isPending} className={button}>
          {t('commonSave')}
        </button>
      </form>
    </ProfileCard>
  );
}

function PasswordForm({ user }: { user: ApiUser }) {
  const { t } = useTranslation();
  const change = useChangePassword();
  const logoutOthers = useLogoutOthers();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const nextError = newPasswordError(next);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setShowErrors(true);
    if (nextError || (user.hasPassword && !current)) return;
    change.mutate(
      { newPassword: next, ...(user.hasPassword && { currentPassword: current }) },
      {
        onSuccess: () => {
          setCurrent('');
          setNext('');
          setShowErrors(false);
        },
      },
    );
  }

  return (
    <ProfileCard title={t('accountSecurityTitle')}>
      <form onSubmit={handleSubmit} noValidate className={lightForm}>
        {!user.hasPassword && <p className="text-sm text-brand-800">{t('accountNoPassword')}</p>}
        {user.hasPassword && (
          <PasswordField
            label={t('accountCurrentPassword')}
            autoComplete="current-password"
            value={current}
            onChange={setCurrent}
            errorKey={showErrors && !current ? 'buyNowErrorRequired' : null}
          />
        )}
        <PasswordField
          label={t('authNewPasswordLabel')}
          autoComplete="new-password"
          value={next}
          onChange={setNext}
          errorKey={showErrors ? nextError : null}
          hint={t('authPasswordHint')}
        />
        {change.error && (
          <p role="alert" className="text-sm font-medium text-red-700">
            {t(authErrorKey(change.error))}
          </p>
        )}
        {change.isSuccess && (
          <p role="status" className="text-sm font-medium text-green-700">
            {t('accountPasswordChanged')}
          </p>
        )}
        <button type="submit" disabled={change.isPending} className={button}>
          {t(user.hasPassword ? 'accountChangePassword' : 'accountSetPassword')}
        </button>
      </form>
      <p className="text-sm text-brand-100">{t('accountLogoutOthersIntro')}</p>
      <button type="button" disabled={logoutOthers.isPending} onClick={() => logoutOthers.mutate()} className={button}>
        {t('accountLogoutOthers')}
      </button>
    </ProfileCard>
  );
}
