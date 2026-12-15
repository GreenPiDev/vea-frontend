import { useTranslation } from 'react-i18next';
import { useMyOffersAsBuyer, type ApiOffer } from '../../lib/api/domains/offers';
import GenericTable, { type GenericTableColumn } from '../common/GenericTable';
import { offerStatusKey, formatAmount } from './offerDisplay';

// The offers the logged-in user made as a buyer (GET /offers/mine/buying).
// Every role except SUPERADMIN can buy, so this table is shared by
// BuyerPanel (VISITOR), ArtistPanel (SELLER) and CuratorPanel
// (GALLERY_ADMIN). Read-only: accept/pay/deliver/release are seller/backend
// owned transitions.
export default function BuyerOfferTable() {
  const { t } = useTranslation();
  const { data: offers, isLoading } = useMyOffersAsBuyer();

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
        return <span className="text-xs text-brand-500">{t('buyerOfferDecisionPending')}</span>;
      },
    },
  ];

  return (
    <GenericTable
      columns={columns}
      data={offers}
      getRowKey={(offer) => offer.id}
      isLoading={isLoading}
      emptyMessage={t('buyerOffersEmpty')}
    />
  );
}
