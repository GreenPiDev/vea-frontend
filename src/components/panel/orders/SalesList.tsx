import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useMySales, useOrganizationSales, type ApiSellerOrder } from '../../../lib/api/domains/orders';
import { useAuth } from '../../../lib/auth/AuthContext';
import { ORDER_STAGES, canShip, orderStage, payoutStage } from '../../../lib/orderDisplay';
import { formatDateTime } from '../orgDetailFormat';
import { orderDetailPath } from '../../../lib/orderRoutes';
import { TruckIcon } from '../../layout/icons';
import Tooltip from '../../layout/Tooltip';
import { type GenericTableColumn } from '../../common/GenericTable';
import PagedList from '../../common/PagedList';
import { usePagedListState } from '../../../lib/usePagedListState';
import { orderArtworkColumn, orderCommonColumns, orderListFilters, type OrderListFilters } from './orderColumns';
import ShipByCountdown from './ShipByCountdown';
import ShipOrderModal from './ShipOrderModal';

// Rows that wait on the gallery: a transfer to confirm, an order to ship.
const ROW_TINT: Partial<Record<ReturnType<typeof orderStage>, string>> = {
  awaitingPayment: 'bg-violet-50',
  toShip: 'bg-amber-50',
};

/**
 * "Satışlarım" (artist, own works) / "Satışlar" (gallery admin, every artist
 * of the gallery). Orders still to ship are tinted; a row opens the detail
 * page (shipping and, gallery admin, refunds). Shipping is also offered
 * straight from the row's actions column.
 */
export default function SalesList({ scope }: { scope: 'artist' | 'organization' }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  // Both hooks are called (rules of hooks); only the one in scope fetches —
  // the other endpoint would 403 for this role.
  const list = usePagedListState<OrderListFilters>({});
  const artistSales = useMySales(list.params, scope === 'artist');
  const orgSales = useOrganizationSales(list.params, scope === 'organization');
  const query = scope === 'artist' ? artistSales : orgSales;
  const [shippingOrder, setShippingOrder] = useState<ApiSellerOrder | null>(null);

  const buyerColumn: GenericTableColumn<ApiSellerOrder> = {
    key: 'buyer',
    header: t('orderColBuyer'),
    render: (order) => (
      <div className="text-sm">
        <p className="max-w-48 truncate text-brand-900">{order.shippingAddress?.contactName ?? order.buyer.email}</p>
        {order.shippingAddress && <p className="max-w-48 truncate text-xs text-brand-600">{order.shippingAddress.city}</p>}
      </div>
    ),
  };

  // Paid, not shipped yet: time left until the promised ship-by deadline.
  const shipByColumn: GenericTableColumn<ApiSellerOrder> = {
    key: 'shipBy',
    header: t('orderColShipBy'),
    render: (order) =>
      orderStage(order) === 'toShip' && order.shipBy ? (
        <ShipByCountdown shipBy={order.shipBy} />
      ) : (
        <span className="text-xs text-brand-400">—</span>
      ),
  };

  // The artist's share of a completed sale: due until the gallery records it.
  const payoutColumn: GenericTableColumn<ApiSellerOrder> = {
    key: 'payout',
    header: t('orderColPayout'),
    render: (order) => {
      const stage = payoutStage(order);
      if (stage === 'paid' && order.payout) {
        return (
          <span className="whitespace-nowrap text-xs text-green-800">
            {t('payoutPaidOn', { date: formatDateTime(order.payout.paidAt, i18n.language) })}
          </span>
        );
      }
      if (stage === 'due') {
        return (
          <span className="whitespace-nowrap rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900">
            {t('payoutDue')}
          </span>
        );
      }
      return <span className="text-xs text-brand-400">—</span>;
    },
  };

  const actionsColumn: GenericTableColumn<ApiSellerOrder> = {
    key: 'actions',
    header: t('orderColActions'),
    render: (order) => {
      if (!canShip(order)) return <span className="text-xs text-brand-400">—</span>;
      const label = t(order.status === 'SHIPPED' ? 'orderShipEditTitle' : 'orderShipTitle');
      return (
        <Tooltip label={label} placement="top" align="end">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShippingOrder(order);
            }}
            aria-label={label}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-brand-300 bg-white text-brand-700 transition-colors hover:bg-brand-100 hover:text-brand-900"
          >
            <TruckIcon className="h-4 w-4" />
          </button>
        </Tooltip>
      );
    },
  };

  return (
    <>
      <PagedList<ApiSellerOrder, OrderListFilters>
        list={list}
        query={query}
        searchPlaceholder={t('salesSearchPlaceholder')}
        filters={orderListFilters(t, 'seller', {
          // The artist's list never holds an unconfirmed transfer (the gallery's does).
          stages: scope === 'artist' ? ORDER_STAGES.filter((stage) => stage !== 'awaitingPayment') : ORDER_STAGES,
          payout: true,
        })}
        columns={[
          orderArtworkColumn(t),
          buyerColumn,
          ...orderCommonColumns(t, i18n.language, 'seller'),
          shipByColumn,
          payoutColumn,
          actionsColumn,
        ]}
        getRowKey={(order) => order.id}
        emptyMessage={t('salesEmpty')}
        onRowClick={(order) => navigate(orderDetailPath(user?.role, 'seller', order.id))}
        getRowClassName={(order) => ROW_TINT[orderStage(order)] ?? ''}
      />
      {shippingOrder && <ShipOrderModal order={shippingOrder} onClose={() => setShippingOrder(null)} />}
    </>
  );
}
