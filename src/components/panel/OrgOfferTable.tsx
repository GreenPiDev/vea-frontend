import { useTranslation } from 'react-i18next';
import { useOrganizationOffers, type ApiOffer } from '../../lib/api/domains/offers';
import GenericTable, { type GenericTableColumn } from '../common/GenericTable';
import ArtistDecisionBadge from './ArtistDecisionBadge';
import { formatAmount, offerStatusKey } from './offerDisplay';

// Admin's org-wide, read-only view — every offer on any artwork by any
// artist in this admin's organization, buyer identity included (unlike
// ArtistOfferTable.tsx). No accept/reject action here — the admin only
// observes the artist's own (informal) decision, see artistDecision's
// comment in vea-api's OffersService. First consumer of GenericTable — see
// its comment for the plan to migrate the other panel tables.
export default function OrgOfferTable() {
  const { t } = useTranslation();
  const { data: offers, isLoading } = useOrganizationOffers();

  const columns: GenericTableColumn<ApiOffer>[] = [
    {
      key: 'artist',
      header: t('orgOfferArtist'),
      render: (offer) => <span className="text-brand-900">{offer.artwork?.artistProfile?.displayName ?? '—'}</span>,
    },
    {
      key: 'artwork',
      header: t('orgOfferArtwork'),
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
      header: t('orgOfferBuyer'),
      render: (offer) => <span className="text-brand-700">{offer.buyer?.email ?? '—'}</span>,
    },
    {
      key: 'amount',
      header: t('orgOfferAmount'),
      render: (offer) => <span className="text-brand-900">{formatAmount(offer.amount, offer.currency)}</span>,
    },
    {
      key: 'status',
      header: t('orgOfferStatus'),
      render: (offer) => <span className="text-brand-700">{t(offerStatusKey(offer))}</span>,
    },
    {
      key: 'artistDecision',
      header: t('orgOfferArtistDecision'),
      render: (offer) => <ArtistDecisionBadge decision={offer.artistDecision} />,
    },
  ];

  return (
    <GenericTable
      columns={columns}
      data={offers}
      getRowKey={(offer) => offer.id}
      isLoading={isLoading}
      emptyMessage={t('orgOfferEmpty')}
    />
  );
}
