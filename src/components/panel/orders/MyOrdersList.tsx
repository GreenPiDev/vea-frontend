import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useMyOrders, type ApiOrder } from '../../../lib/api/domains/orders';
import { useAuth } from '../../../lib/auth/AuthContext';
import { orderDetailPath } from '../../../lib/orderRoutes';
import PagedList from '../../common/PagedList';
import { usePagedListState } from '../../../lib/usePagedListState';
import { orderArtworkColumn, orderCommonColumns } from './orderColumns';

/** "Siparişlerim" — the buyer's purchases; a row opens the order's detail page (tracking, "Teslim aldım"). */
export default function MyOrdersList() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const list = usePagedListState<Record<string, never>>({});
  const query = useMyOrders(list.params);

  return (
    <PagedList<ApiOrder, Record<string, never>>
      list={list}
      query={query}
      searchPlaceholder={t('myOrdersSearchPlaceholder')}
      columns={[orderArtworkColumn(t), ...orderCommonColumns(t, i18n.language, 'buyer')]}
      getRowKey={(order) => order.id}
      emptyMessage={t('myOrdersEmpty')}
      onRowClick={(order) => navigate(orderDetailPath(user?.role, 'buyer', order.id))}
    />
  );
}
