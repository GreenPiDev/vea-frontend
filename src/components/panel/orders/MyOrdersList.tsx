import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useMyOrders, type ApiOrder } from '../../../lib/api/domains/orders';
import { useAuth } from '../../../lib/auth/AuthContext';
import { orderDetailPath } from '../../../lib/orderRoutes';
import PagedList from '../../common/PagedList';
import { usePagedListState } from '../../../lib/usePagedListState';
import { orderArtworkColumn, orderCommonColumns, orderListFilters, type OrderListFilters } from './orderColumns';

/** "Siparişlerim" — the buyer's purchases; a row opens the order's detail page (tracking, "Teslim aldım"). */
export default function MyOrdersList() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const list = usePagedListState<OrderListFilters>({});
  const query = useMyOrders(list.params);

  return (
    <PagedList<ApiOrder, OrderListFilters>
      list={list}
      query={query}
      searchPlaceholder={t('myOrdersSearchPlaceholder')}
      filters={orderListFilters(t, 'buyer')}
      columns={[orderArtworkColumn(t), ...orderCommonColumns(t, i18n.language, 'buyer')]}
      getRowKey={(order) => order.id}
      emptyMessage={t('myOrdersEmpty')}
      onRowClick={(order) => navigate(orderDetailPath(user?.role, 'buyer', order.id))}
    />
  );
}
