import { currentIntlLocale } from '../../lib/i18n';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMyOffersAsSeller, useSetArtistDecision, type ApiOffer, type ArtistDecision } from '../../lib/api/domains/offers';
import ConfirmModal from '../common/ConfirmModal';
import GenericTable, { type GenericTableColumn } from '../common/GenericTable';

import { offerStatusKey, formatAmount } from './offerDisplay';

// The artist's own view of offers on their artworks — no buyer identity
// (only the org's admins get that, see OrgOfferTable.tsx). The
// approve/reject action here is a one-time, irreversible, purely informal
// signal (ArtistDecision) that never touches the real Offer.status state
// machine — see vea-api's OffersService.setArtistDecision. Second
// GenericTable consumer after OrgOfferTable.tsx.
export default function ArtistOfferTable() {
  const { t } = useTranslation();
  const { data: offers, isLoading } = useMyOffersAsSeller();
  const setDecision = useSetArtistDecision();
  const [confirming, setConfirming] = useState<{ offer: ApiOffer; decision: ArtistDecision } | null>(null);

  const columns: GenericTableColumn<ApiOffer>[] = [
    {
      key: 'artwork',
      header: t('artistOfferArtwork'),
      render: (offer) => {
        const exhibitionTitle = offer.artwork?.exhibitionLinks?.[0]?.exhibition.title;
        return (
          <div className="flex items-center gap-3">
            {offer.artwork?.imageUrl ? (
              <img
                src={offer.artwork.imageUrl}
                alt=""
                loading="lazy"
                className="h-12 w-12 shrink-0 rounded object-cover"
              />
            ) : (
              <div className="h-12 w-12 shrink-0 rounded bg-brand-100" />
            )}
            <div>
              <p className="font-medium text-brand-900">{offer.artwork?.title ?? offer.artworkId}</p>
              {exhibitionTitle && <p className="text-xs text-brand-500">{exhibitionTitle}</p>}
            </div>
          </div>
        );
      },
    },
    {
      key: 'buyer',
      header: t('artistOfferBuyer'),
      render: (offer) => <span className="text-brand-900">{offer.buyer?.name || offer.buyer?.email || '—'}</span>,
    },
    {
      key: 'amount',
      header: t('artistOfferAmount'),
      render: (offer) => <span className="text-brand-900">{formatAmount(offer.amount, offer.currency)}</span>,
    },
    {
      key: 'status',
      header: t('artistOfferStatus'),
      render: (offer) => <span className="text-brand-700">{t(offerStatusKey(offer))}</span>,
    },
    {
      key: 'decision',
      header: t('artistOfferDecisionCol'),
      render: (offer) => {
        const canDecide = !offer.artistDecision && offer.status === 'PENDING';

        if (!canDecide) {
          if (offer.artistDecision === 'APPROVED') {
            return (
              <span className="rounded-full bg-green-100 px-2 py-1 text-xs font-medium text-green-800">
                {t('artistOfferApproved')}
              </span>
            );
          }
          if (offer.artistDecision === 'REJECTED') {
            return (
              <span className="rounded-full bg-red-100 px-2 py-1 text-xs font-medium text-red-800">
                {t('artistOfferRejected')}
              </span>
            );
          }
          return <span className="text-xs text-brand-500">—</span>;
        }

        return (
          <div className="flex gap-2">
            <button
              onClick={() => setConfirming({ offer, decision: 'APPROVED' })}
              className="rounded-md bg-brand-700 px-2 py-1 text-xs font-medium text-white hover:bg-brand-800"
            >
              {t('artistOfferApprove')}
            </button>
            <button
              onClick={() => setConfirming({ offer, decision: 'REJECTED' })}
              className="rounded-md border border-red-300 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              {t('artistOfferReject')}
            </button>
          </div>
        );
      },
    },
  ];

  const confirmingOffer = confirming?.offer;
  const listPrice = confirmingOffer?.artwork?.priceAmount;
  // Discount only makes sense against the artwork's own list price in the
  // same currency; otherwise it's omitted rather than guessed.
  const discountPercent =
    confirmingOffer && listPrice && listPrice > 0 && confirmingOffer.artwork?.currency === confirmingOffer.currency
      ? Math.max(0, Math.round(((listPrice - confirmingOffer.amount) / listPrice) * 1000) / 10)
      : null;

  return (
    <>
      <GenericTable
        columns={columns}
        data={offers}
        getRowKey={(offer) => offer.id}
        isLoading={isLoading}
        emptyMessage={t('artistOfferEmpty')}
      />
      {confirming && confirmingOffer && (
        <ConfirmModal
          message={t('artistOfferConfirmPrompt')}
          confirmLabel={t(confirming.decision === 'APPROVED' ? 'artistOfferApprove' : 'artistOfferReject')}
          tone={confirming.decision === 'REJECTED' ? 'danger' : 'primary'}
          isSubmitting={setDecision.isPending}
          onCancel={() => setConfirming(null)}
          onConfirm={() => {
            setDecision.mutate({ offerId: confirmingOffer.id, decision: confirming.decision });
            setConfirming(null);
          }}
        >
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-md bg-brand-50 p-3 text-sm">
            <dt className="text-brand-500">{t('artistOfferArtwork')}</dt>
            <dd className="font-medium text-brand-900">{confirmingOffer.artwork?.title ?? confirmingOffer.artworkId}</dd>
            {listPrice !== undefined && confirmingOffer.artwork && (
              <>
                <dt className="text-brand-500">{t('artistOfferListPrice')}</dt>
                <dd className="text-brand-900">{formatAmount(listPrice, confirmingOffer.artwork.currency)}</dd>
              </>
            )}
            <dt className="text-brand-500">{t('artistOfferAmount')}</dt>
            <dd className="font-medium text-brand-900">{formatAmount(confirmingOffer.amount, confirmingOffer.currency)}</dd>
            {discountPercent !== null && (
              <>
                <dt className="text-brand-500">{t('artistOfferDiscount')}</dt>
                <dd className="text-brand-900">%{discountPercent.toLocaleString(currentIntlLocale())}</dd>
              </>
            )}
            <dt className="text-brand-500">{t('artistOfferBuyer')}</dt>
            <dd className="text-brand-900">
              {confirmingOffer.buyer?.name || confirmingOffer.buyer?.email || '—'}
            </dd>
          </dl>
        </ConfirmModal>
      )}
    </>
  );
}
