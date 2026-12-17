import { useTranslation } from 'react-i18next';
import { useCustomers, type CustomerFilters } from '../../../lib/api/domains/users';
import { usePagedListState } from '../../../lib/usePagedListState';
import PagedList from '../../common/PagedList';
import { useUserColumns } from './useUserColumns';

// Gallery admin: everyone who has bid on or bought a work. Read-only.
export default function CustomerList() {
  const { t } = useTranslation();
  const list = usePagedListState<CustomerFilters>({});
  const query = useCustomers(list.params);
  const columns = useUserColumns();

  return (
    <PagedList
      list={list}
      query={query}
      searchPlaceholder={t('userSearch')}
      filters={[
        {
          key: 'activity',
          label: t('userColActivity'),
          options: [
            { value: 'purchased', label: t('customerFilterPurchased') },
            { value: 'refunded', label: t('customerFilterRefunded') },
            { value: 'offer-only', label: t('customerFilterOfferOnly') },
          ],
        },
        {
          key: 'status',
          label: t('userColStatus'),
          options: [
            { value: 'active', label: t('userStatusActive') },
            { value: 'inactive', label: t('userStatusInactive') },
          ],
        },
      ]}
      columns={columns}
      getRowKey={(user) => user.id}
      emptyMessage={t('customersEmpty')}
    />
  );
}
