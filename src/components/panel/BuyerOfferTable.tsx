import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { canManageOffer, useCancelOffer, useMyOffersAsBuyer, type ApiOffer } from '../../lib/api/domains/offers';
import ConfirmModal from '../common/ConfirmModal';
import GenericTable, { type GenericTableColumn } from '../common/GenericTable';
import { offerStatusKey, formatAmount } from './offerDisplay';
import UpdateOfferModal from './UpdateOfferModal';

// The offers the logged-in user made as a buyer (GET /offers/mine/buying).
// Every role except SUPERADMIN can buy, so this table is shared by
// BuyerPanel (VISITOR), ArtistPanel (SELLER) and CuratorPanel
// (GALLERY_ADMIN). While an offer is open (canManageOffer) the buyer can
// update its amount or cancel it; accept/pay/deliver/release stay
// seller/backend owned transitions.
export default function BuyerOfferTable() {
  const { t } = useTranslation();
  const { data: offers, isLoading } = useMyOffersAsBuyer();
  const cancelOffer = useCancelOffer();
  const [updating, setUpdating] = useState<ApiOffer | null>(null);
  const [cancelling, setCancelling] = useState<ApiOffer | null>(null);

  const columns: GenericTableColumn<ApiOffer>[] = [
    {
      key: 'artwork',
      header: t('buyerOfferArtwork'),
      render: (offer) => (
        <div className="flex items-center gap-3">
          {offer.artwork?.imageUrl ? (
            <img src={offer.artwork.imageUrl} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded object-cover" />
          ) : (
            <div className="h-12 w-12 shrink-0 rounded bg-brand-100" />
          )}
          <span className="font-medium text-brand-900">{offer.artwork?.title ?? offer.artworkId}</span>
        </div>
      ),
    },
    {
      key: 'amount',
      header: t('buyerOfferAmount'),
      render: (offer) => <span className="text-brand-900">{formatAmount(offer.amount, offer.currency)}</span>,
    },
    {
      key: 'status',
      header: t('buyerOfferStatus'),
      render: (offer) => <span className="text-brand-700">{t(offerStatusKey(offer))}</span>,
    },
    {
      key: 'decision',
      header: t('buyerOfferDecisionCol'),
      render: (offer) => {
        if (offer.artistDecision === 'APPROVED') {
          return <span className="text-xs font-medium text-green-700">{t('buyerOfferDecisionApproved')}</span>;
        }
        if (offer.artistDecision === 'REJECTED') {
          return (
            <>
              <p className="text-xs font-medium text-red-700">{t('buyerOfferDecisionRejected')}</p>
              <p className="text-xs text-brand-500">{t('buyerOfferRejectedHint')}</p>
            </>
          );
        }
        // A cancelled/superseded offer never reaches the artist's decision, and
        // a direct purchase (BUY_NOW) has none — it was bought at the list price.
        if (offer.status === 'CANCELLED' || offer.kind === 'BUY_NOW') {
          return <span className="text-xs text-brand-500">—</span>;
        }
        return <span className="text-xs text-brand-500">{t('buyerOfferDecisionPending')}</span>;
      },
    },
    {
      key: 'actions',
      header: t('buyerOfferActions'),
      render: (offer) =>
        canManageOffer(offer) ? (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setUpdating(offer)}
              className="rounded-md bg-brand-700 px-2 py-1 text-xs font-medium text-white hover:bg-brand-800"
            >
              {t('buyerOfferUpdate')}
            </button>
            <button
              type="button"
              onClick={() => setCancelling(offer)}
              className="rounded-md border border-red-300 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              {t('buyerOfferCancel')}
            </button>
          </div>
        ) : (
          <span className="text-xs text-brand-500">—</span>
        ),
    },
  ];

  return (
    <>
      <GenericTable
        columns={columns}
        data={offers}
        getRowKey={(offer) => offer.id}
        isLoading={isLoading}
        emptyMessage={t('buyerOffersEmpty')}
      />

      {updating && <UpdateOfferModal offer={updating} onClose={() => setUpdating(null)} />}

      {cancelling && (
        <ConfirmModal
          message={t('buyerOfferCancelConfirm')}
          confirmLabel={t('buyerOfferCancel')}
          cancelLabel={t('commonCancel')}
          tone="danger"
          isSubmitting={cancelOffer.isPending}
          onCancel={() => setCancelling(null)}
          onConfirm={() => cancelOffer.mutate(cancelling.id, { onSuccess: () => setCancelling(null) })}
        >
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-brand-500">{t('buyerOfferArtwork')}</dt>
            <dd className="font-medium text-brand-900">{cancelling.artwork?.title ?? cancelling.artworkId}</dd>
            <dt className="text-brand-500">{t('buyerOfferAmount')}</dt>
            <dd className="text-brand-900">{formatAmount(cancelling.amount, cancelling.currency)}</dd>
          </dl>
        </ConfirmModal>
      )}
    </>
  );
}
