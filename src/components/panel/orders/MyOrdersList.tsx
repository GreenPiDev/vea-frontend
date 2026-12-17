import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useMyOrders, type ApiOrder } from '../../../lib/api/domains/orders';
import { useAuth } from '../../../lib/auth/AuthContext';
import { orderDetailPath } from '../../../lib/orderRoutes';
import GenericTable from '../../common/GenericTable';
import { orderArtworkColumn, orderCommonColumns } from './orderColumns';

/** "Siparişlerim" — the buyer's purchases; a row opens the order's detail page (tracking, "Teslim aldım"). */
export default function MyOrdersList() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: orders, isLoading } = useMyOrders();

  return (
    <GenericTable<ApiOrder>
      columns={[orderArtworkColumn(t), ...orderCommonColumns(t, i18n.language, 'buyer')]}
      data={orders}
      getRowKey={(order) => order.id}
      isLoading={isLoading}
      emptyMessage={t('myOrdersEmpty')}
      onRowClick={(order) => navigate(orderDetailPath(user?.role, 'buyer', order.id))}
    />
  );
}
