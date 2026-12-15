import { useTranslation } from 'react-i18next';
import {
  useMyOrgOffers,
  type ApiOrgOverviewOfferRow,
  type OrgOfferFilters,
} from '../../lib/api/domains/organizations';
import { usePagedListState } from '../../lib/usePagedListState';
import type { GenericTableColumn } from '../common/GenericTable';
import PagedList from '../common/PagedList';
import ArtistDecisionBadge from './ArtistDecisionBadge';
import { formatAmount, offerStatusKey } from './offerDisplay';
import { useOrgOfferFilters } from './useOrgOfferFilters';

// Curator's "Tüm Gelen Teklifler" — every offer on any artwork by any artist
// in this admin's organization, buyer identity included (unlike
// ArtistOfferTable.tsx). Searchable (artwork, artist, buyer e-mail),
// filterable (status, artist decision) and paged server-side through the
// shared PagedList, same as the SUPERADMIN's OrgDetailOffersTab. Read-only:
// the admin only observes the artist's own (informal) decision, see
// artistDecision's comment in vea-api's OffersService.
export default function OrgOfferTable() {
  const { t } = useTranslation();
  const list = usePagedListState<OrgOfferFilters>({});
  const query = useMyOrgOffers(list.params);
  const filters = useOrgOfferFilters();

  const columns: GenericTableColumn<ApiOrgOverviewOfferRow>[] = [
    {
      key: 'artist',
      header: t('orgOfferArtist'),
      render: (offer) => (
        <span className="text-brand-900">
          {offer.artwork.artistDisplayName || offer.artwork.artistProfile.displayName}
        </span>
      ),
    },
    {
      key: 'artwork',
      header: t('orgOfferArtwork'),
      render: (offer) => {
        const exhibitionTitle = offer.artwork.exhibitionLinks?.[0]?.exhibition.title;
        return (
          <div className="flex items-center gap-3">
            {offer.artwork.imageUrl ? (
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
              <p className="font-medium text-brand-900">{offer.artwork.title}</p>
              {exhibitionTitle && <p className="text-xs text-brand-500">{exhibitionTitle}</p>}
            </div>
          </div>
        );
      },
    },
    {
      key: 'buyer',
      header: t('orgOfferBuyer'),
      render: (offer) => <span className="text-brand-700">{offer.buyer.email}</span>,
    },
    {
      key: 'amount',
      header: t('orgOfferAmount'),
      render: (offer) => (
        <span className="whitespace-nowrap tabular-nums text-brand-900">{formatAmount(offer.amount, offer.currency)}</span>
      ),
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
    <PagedList
      list={list}
      query={query}
      searchPlaceholder={t('orgDetailOfferSearch')}
      filters={filters}
      columns={columns}
      getRowKey={(offer) => offer.id}
      emptyMessage={t('orgOfferEmpty')}
    />
  );
}
