import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePayArtist } from '../../../lib/api/domains/orders';
import { formatIban } from '../../../lib/iban';

interface PayArtistModalProps {
  orderId: string;
  artworkTitle: string;
  /** Already formatted. */
  amount: string;
  account: { accountHolder: string | null; iban: string | null };
  onClose: () => void;
}

/**
 * The gallery records that it sent the artist their share (amount −
 * commission) — the transfer itself is made from the gallery's bank. An
 * optional note keeps e.g. the receipt number. Once per sale.
 */
export default function PayArtistModal({ orderId, artworkTitle, amount, account, onClose }: PayArtistModalProps) {
  const { t } = useTranslation();
  const payArtist = usePayArtist();
  const [note, setNote] = useState('');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pay-artist-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-lg bg-white p-5 shadow-lg"
      >
        <h3 id="pay-artist-title" className="text-base font-semibold text-brand-950">
          {t('payoutMarkPaid')}
        </h3>
        <p className="mt-2 text-sm text-brand-800">{t('payoutPrompt', { title: artworkTitle, amount })}</p>
        <div className="mt-3 rounded-md bg-brand-50 px-3 py-2 text-sm">
          {account.iban ? (
            <>
              <p className="text-brand-900">{account.accountHolder}</p>
              <p className="break-all font-mono text-brand-800">{formatIban(account.iban)}</p>
            </>
          ) : (
            <p className="text-amber-900">{t('payoutNoIban')}</p>
          )}
        </div>
        <label htmlFor="payout-note" className="mt-3 block text-sm font-medium text-brand-900">
          {t('payoutNote')}
        </label>
        <input
          id="payout-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={200}
          placeholder={t('payoutNotePlaceholder')}
          className="mt-1 w-full rounded-md border border-brand-300 px-3 py-2 text-sm text-brand-900 focus:border-brand-600 focus:outline-none"
        />
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-brand-300 px-3 py-1.5 text-sm text-brand-700 hover:bg-brand-100"
          >
            {t('commonCancel')}
          </button>
          <button
            type="button"
            disabled={payArtist.isPending}
            onClick={() => payArtist.mutate({ orderId, note: note.trim() || undefined }, { onSuccess: onClose })}
            className="rounded-md bg-brand-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-50"
          >
            {t('payoutConfirm')}
          </button>
        </div>
      </div>
    </div>
  );
}
