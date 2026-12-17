import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useUpdatePayoutAccount, type ApiArtistProfile } from '../../lib/api/domains/artistProfiles';
import { formatIban, isValidIban } from '../../lib/iban';
import ProfileCard from './ProfileCard';

/**
 * The artist's own payout account: where the gallery sends their share of
 * each completed sale (amount − commission). Shown on the artist's profile.
 */
export default function PayoutAccountForm({ profile }: { profile: ApiArtistProfile }) {
  const { t } = useTranslation();
  const update = useUpdatePayoutAccount();
  const [accountHolder, setAccountHolder] = useState(profile.payoutAccountHolder ?? '');
  const [iban, setIban] = useState(profile.payoutIban ? formatIban(profile.payoutIban) : '');
  const [showErrors, setShowErrors] = useState(false);

  const holderInvalid = accountHolder.trim().length < 2;
  const ibanInvalid = !isValidIban(iban);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (holderInvalid || ibanInvalid) {
      setShowErrors(true);
      return;
    }
    update.mutate({ accountHolder: accountHolder.trim(), iban });
  }

  const input =
    'rounded-md border border-brand-300 bg-brand-200 px-3 py-2 text-sm text-brand-900 outline-none focus:border-brand-500';
  return (
    <ProfileCard title={t('payoutAccountTitle')}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
        <p className="text-sm text-brand-100">{t('payoutAccountIntro')}</p>
        {!profile.payoutIban && (
          <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">{t('payoutAccountMissing')}</p>
        )}
        <label className="flex flex-col gap-1 text-sm text-brand-100">
          {t('bankAccountHolder')}
          <input
            value={accountHolder}
            onChange={(e) => setAccountHolder(e.target.value)}
            maxLength={140}
            className={input}
          />
          {showErrors && holderInvalid && <span className="text-red-300">{t('buyNowErrorRequired')}</span>}
        </label>
        <label className="flex flex-col gap-1 text-sm text-brand-100">
          IBAN
          <input
            value={iban}
            onChange={(e) => setIban(e.target.value)}
            maxLength={42}
            autoComplete="off"
            placeholder="TR00 0000 0000 0000 0000 0000 00"
            className={`${input} font-mono`}
          />
          {showErrors && ibanInvalid && <span className="text-red-300">{t('ibanInvalid')}</span>}
        </label>
        <button
          type="submit"
          disabled={update.isPending}
          className="self-start rounded-md bg-brand-700 px-3 py-2 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-50"
        >
          {t('commonSave')}
        </button>
      </form>
    </ProfileCard>
  );
}
