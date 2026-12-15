import { useTranslation } from 'react-i18next';
import type { OrgOfferFilters } from '../../lib/api/domains/organizations';
import type { OfferStatus } from '../../lib/api/domains/offers';
import type { PagedListFilter } from '../common/PagedList';
import { OFFER_STATUS_KEYS } from './offerDisplay';

// Status + artist-decision filters of the org-wide offer lists — shared by
// the curator's OrgOfferTable and the SUPERADMIN's OrgDetailOffersTab (both
// backed by vea-api's OrganizationsService.listOffersForOverview).
export function useOrgOfferFilters(): PagedListFilter<OrgOfferFilters>[] {
  const { t } = useTranslation();
  return [
    {
      key: 'status',
      label: t('orgOfferStatus'),
      options: (Object.keys(OFFER_STATUS_KEYS) as OfferStatus[]).map((status) => ({
        value: status,
        label: t(OFFER_STATUS_KEYS[status]),
      })),
    },
    {
      key: 'decision',
      label: t('orgOfferArtistDecision'),
      options: [
        { value: 'APPROVED', label: t('orgOfferDecisionApproved') },
        { value: 'REJECTED', label: t('orgOfferDecisionRejected') },
        { value: 'NONE', label: t('orgDetailOfferDecisionNone') },
      ],
    },
  ];
}
