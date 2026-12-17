import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { copyToClipboard } from '../../lib/copyToClipboard';
import { formatIban } from '../../lib/iban';
import { currentIntlLocale } from '../../lib/i18n';
import { CopyIcon } from '../layout/icons';

interface BankTransferDetailsProps {
  bankName: string;
  accountHolder: string;
  iban: string;
  /** Minor units. */
  amount: number;
  currency: string;
  reference: string;
  deadline: string | null;
}

/**
 * Where to send a bank transfer: amount, account, IBAN and the payment code
 * to write in the description — each copyable — and until when the artwork
 * is held. Shown right after "Hemen Al" with bank transfer, and on the order
 * page while the transfer is awaited.
 */
export default function BankTransferDetails(props: BankTransferDetailsProps) {
  const { t } = useTranslation();
  const amount = new Intl.NumberFormat(currentIntlLocale(), { style: 'currency', currency: props.currency }).format(
    props.amount / 100,
  );
  const deadline = props.deadline
    ? new Intl.DateTimeFormat(currentIntlLocale(), { dateStyle: 'long', timeStyle: 'short' }).format(
        new Date(props.deadline),
      )
    : null;

  const rows: { label: string; value: string; copy?: string; mono?: boolean; strong?: boolean }[] = [
    { label: t('transferAmount'), value: amount, strong: true },
    { label: t('transferBank'), value: props.bankName },
    { label: t('transferAccountHolder'), value: props.accountHolder, copy: props.accountHolder },
    { label: 'IBAN', value: formatIban(props.iban), copy: props.iban, mono: true },
    { label: t('transferReference'), value: props.reference, copy: props.reference, mono: true, strong: true },
  ];

  return (
    <div className="flex flex-col gap-3">
      <dl className="divide-y divide-brand-100 rounded-lg border border-brand-200 bg-white">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-3 px-4 py-2.5">
            <dt className="shrink-0 text-sm text-brand-600">{row.label}</dt>
            <dd className="flex min-w-0 items-center gap-1.5">
              <span
                className={`min-w-0 break-all text-right text-sm ${row.mono ? 'font-mono' : ''} ${
                  row.strong ? 'font-semibold text-brand-950' : 'text-brand-900'
                }`}
              >
                {row.value}
              </span>
              {row.copy && (
                <button
                  type="button"
                  onClick={() => {
                    void copyToClipboard(row.copy!).then((ok) =>
                      ok ? toast.success(t('transferCopied', { what: row.label })) : toast.error(t('copyFailed')),
                    );
                  }}
                  aria-label={t('transferCopy', { what: row.label })}
                  className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-brand-500 hover:bg-brand-100 hover:text-brand-900"
                >
                  <CopyIcon className="h-4 w-4" />
                </button>
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
        {t('transferReferenceNote', { reference: props.reference })}
      </p>
      {deadline && <p className="text-sm text-brand-700">{t('transferDeadlineNote', { deadline })}</p>}
    </div>
  );
}
