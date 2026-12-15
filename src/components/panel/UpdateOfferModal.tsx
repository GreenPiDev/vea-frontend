import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { useUpdateOffer, type ApiOffer } from '../../lib/api/domains/offers';
import { currencySymbol } from '../../lib/currencies';
import { currentIntlLocale } from '../../lib/i18n';
import { isOfferAmountTooLarge, minimumOfferAmountMinor, toMinorUnits } from '../../lib/offerAmount';
import GroupedAmountInput from '../common/GroupedAmountInput';
import { formatAmount } from './offerDisplay';

interface UpdateOfferModalProps {
  offer: ApiOffer;
  onClose: () => void;
}

// Buyer changes the amount of their open offer from the "my offers" tables.
// Sent as a new offer on the same artwork — the backend replaces the old one
// (see useUpdateOffer). The minimum is a UX hint; the backend enforces it.
export default function UpdateOfferModal({ offer, onClose }: UpdateOfferModalProps) {
  const { t } = useTranslation();
  const updateOffer = useUpdateOffer();
  const [amount, setAmount] = useState(String(offer.amount / 100));

  const artwork = offer.artwork;
  // The minimum only applies in the artwork's own currency (an offer always
  // copies it, so this only guards against a missing embed).
  const minMinor =
    artwork && artwork.currency === offer.currency
      ? minimumOfferAmountMinor(artwork.priceAmount, artwork.maxDiscountPercent)
      : null;

  const entered = Number(amount);
  const enteredMinor = amount === '' || !Number.isFinite(entered) ? null : toMinorUnits(entered);
  const belowMinimum = enteredMinor != null && minMinor != null && enteredMinor < minMinor;
  const unchanged = enteredMinor === offer.amount;
  const canSubmit = enteredMinor != null && enteredMinor > 0 && !belowMinimum && !unchanged && !updateOffer.isPending;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit || enteredMinor == null) return;
    if (isOfferAmountTooLarge(entered)) {
      toast.error(t('artworkOfferTooLarge'));
      return;
    }
    updateOffer.mutate({ artworkId: offer.artworkId, amount: enteredMinor }, { onSuccess: onClose });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-lg bg-white p-5 shadow-lg"
      >
        <h3 className="text-base font-semibold text-brand-900">{t('buyerOfferUpdateTitle')}</h3>
        <p className="mt-1 text-sm text-brand-700">{artwork?.title ?? offer.artworkId}</p>

        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          {artwork && (
            <>
              <dt className="text-brand-500">{t('buyerOfferListPrice')}</dt>
              <dd className="text-brand-900">{formatAmount(artwork.priceAmount, artwork.currency)}</dd>
            </>
          )}
          <dt className="text-brand-500">{t('buyerOfferCurrentAmount')}</dt>
          <dd className="font-medium text-brand-900">{formatAmount(offer.amount, offer.currency)}</dd>
        </dl>

        <label className="mt-4 block text-sm font-medium text-brand-900" htmlFor="update-offer-amount">
          {t('buyerOfferNewAmount')}
        </label>
        <div className="mt-2 flex items-center rounded-md border border-brand-300 focus-within:border-brand-600">
          <span className="pl-3 text-sm text-brand-500">{currencySymbol(offer.currency, currentIntlLocale())}</span>
          <GroupedAmountInput
            id="update-offer-amount"
            autoFocus
            value={amount}
            onValueChange={setAmount}
            className="w-full rounded-md px-2 py-2 text-sm text-brand-900 focus:outline-none"
          />
        </div>
        {minMinor != null && (
          <p className={`mt-1 text-xs ${belowMinimum ? 'text-red-700' : 'text-brand-500'}`}>
            {t('artworkOfferMinAmount', { amount: formatAmount(minMinor, offer.currency) })}
          </p>
        )}
        <p className="mt-2 text-xs text-brand-500">{t('buyerOfferUpdateHint')}</p>

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-brand-300 px-3 py-1.5 text-sm text-brand-700 hover:bg-brand-100"
          >
            {t('commonCancel')}
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="rounded-md bg-brand-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-50"
          >
            {t('buyerOfferUpdateSubmit')}
          </button>
        </div>
      </form>
    </div>
  );
}
