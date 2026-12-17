import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useMyBankAccounts,
  useRemoveBankAccount,
  useSaveBankAccount,
  type ApiBankAccount,
} from '../../lib/api/domains/bankAccounts';
import { SUPPORTED_CURRENCIES } from '../../lib/currencies';
import { formatIban, isValidIban } from '../../lib/iban';
import ConfirmModal from '../common/ConfirmModal';

/**
 * "Banka Bilgileri" — the gallery's account for each currency. A buyer who
 * picks bank transfer sees the account matching the artwork's currency; a
 * currency without one offers no bank transfer (card only).
 */
export default function BankAccountSettings() {
  const { t } = useTranslation();
  const { data: accounts, isLoading } = useMyBankAccounts();
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const removeAccount = useRemoveBankAccount();

  if (isLoading) return null;
  const byCurrency = new Map((accounts ?? []).map((a) => [a.currency, a]));

  return (
    <div className="flex max-w-3xl flex-col gap-3">
      <p className="text-sm text-brand-100">{t('bankAccountsIntro')}</p>
      <ul className="flex flex-col gap-3">
        {SUPPORTED_CURRENCIES.map((currency) => {
          const account = byCurrency.get(currency);
          return (
            <li key={currency} className="rounded-lg bg-white p-4 shadow ring-1 ring-brand-200">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-brand-950">{t('bankAccountCurrency', { currency })}</p>
                  {account && editing !== currency ? (
                    <>
                      <p className="mt-1 text-sm text-brand-800">
                        {account.bankName} · {account.accountHolder}
                      </p>
                      <p className="break-all font-mono text-sm text-brand-900">{formatIban(account.iban)}</p>
                    </>
                  ) : (
                    editing !== currency && <p className="mt-1 text-sm text-brand-500">{t('bankAccountNone')}</p>
                  )}
                </div>
                {editing !== currency && (
                  <div className="flex shrink-0 gap-2">
                    {account && (
                      <button
                        type="button"
                        onClick={() => setRemoving(currency)}
                        className="rounded-md border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50"
                      >
                        {t('bankAccountRemove')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditing(currency)}
                      className="rounded-md bg-brand-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-800"
                    >
                      {t(account ? 'bankAccountEdit' : 'bankAccountAdd')}
                    </button>
                  </div>
                )}
              </div>
              {editing === currency && (
                <BankAccountForm currency={currency} account={account} onDone={() => setEditing(null)} />
              )}
            </li>
          );
        })}
      </ul>

      {removing && (
        <ConfirmModal
          message={t('bankAccountRemovePrompt', { currency: removing })}
          confirmLabel={t('bankAccountRemove')}
          tone="danger"
          isSubmitting={removeAccount.isPending}
          onConfirm={() => removeAccount.mutate(removing, { onSuccess: () => setRemoving(null) })}
          onCancel={() => setRemoving(null)}
        />
      )}
    </div>
  );
}

function BankAccountForm({
  currency,
  account,
  onDone,
}: {
  currency: string;
  account: ApiBankAccount | undefined;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const save = useSaveBankAccount();
  const [bankName, setBankName] = useState(account?.bankName ?? '');
  const [accountHolder, setAccountHolder] = useState(account?.accountHolder ?? '');
  const [iban, setIban] = useState(account ? formatIban(account.iban) : '');
  const [showErrors, setShowErrors] = useState(false);

  const errors = {
    bankName: bankName.trim().length < 2,
    accountHolder: accountHolder.trim().length < 2,
    iban: !isValidIban(iban),
  };

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (errors.bankName || errors.accountHolder || errors.iban) {
      setShowErrors(true);
      return;
    }
    save.mutate(
      { currency, bankName: bankName.trim(), accountHolder: accountHolder.trim(), iban },
      { onSuccess: onDone },
    );
  }

  const input =
    'mt-1 w-full rounded-md border border-brand-300 bg-white px-3 py-2 text-sm text-brand-950 focus:border-brand-600 focus:outline-none';
  return (
    <form onSubmit={handleSubmit} noValidate className="mt-3 grid gap-3 md:grid-cols-2">
      <label className="text-sm font-medium text-brand-900">
        {t('bankAccountBankName')}
        <input value={bankName} onChange={(e) => setBankName(e.target.value)} maxLength={100} className={input} />
        {showErrors && errors.bankName && <span className="mt-1 block text-red-600">{t('buyNowErrorRequired')}</span>}
      </label>
      <label className="text-sm font-medium text-brand-900">
        {t('bankAccountHolder')}
        <input
          value={accountHolder}
          onChange={(e) => setAccountHolder(e.target.value)}
          maxLength={140}
          className={input}
        />
        {showErrors && errors.accountHolder && (
          <span className="mt-1 block text-red-600">{t('buyNowErrorRequired')}</span>
        )}
      </label>
      <label className="text-sm font-medium text-brand-900 md:col-span-2">
        IBAN
        <input
          value={iban}
          onChange={(e) => setIban(e.target.value)}
          maxLength={42}
          autoComplete="off"
          placeholder="TR00 0000 0000 0000 0000 0000 00"
          className={`${input} font-mono`}
        />
        {showErrors && errors.iban && <span className="mt-1 block text-red-600">{t('ibanInvalid')}</span>}
      </label>
      <div className="flex justify-end gap-2 md:col-span-2">
        <button
          type="button"
          onClick={onDone}
          className="rounded-md border border-brand-300 px-3 py-1.5 text-sm text-brand-700 hover:bg-brand-100"
        >
          {t('commonCancel')}
        </button>
        <button
          type="submit"
          disabled={save.isPending}
          className="rounded-md bg-brand-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-50"
        >
          {t('commonSave')}
        </button>
      </div>
    </form>
  );
}
