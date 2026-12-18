import type { TFunction } from 'i18next';
import type { GenericTableColumn } from '../../common/GenericTable';
import type { ApiOrder } from '../../../lib/api/domains/orders';
import { ORDER_STAGES, ORDER_STAGE_TONE, orderStage, orderStageKey, type OrderStage } from '../../../lib/orderDisplay';
import type { PagedListFilter } from '../../common/PagedList';
import { formatAmount } from '../offerDisplay';
import { formatDateTime } from '../orgDetailFormat';

// Columns shared by the order tables ("Siparişlerim", "Satışlarım",
// "Satışlar"). Rows open the order's detail page, where the actions live
// (the sales tables add a quick "ship" action of their own).

export function orderArtworkColumn<T extends ApiOrder>(t: TFunction): GenericTableColumn<T> {
  return {
    key: 'artwork',
    header: t('orderColArtwork'),
    render: (order) => (
      <div className="flex items-center gap-3">
        {order.artwork.imageUrl ? (
          <img src={order.artwork.imageUrl} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded object-cover" />
        ) : (
          <div className="h-12 w-12 shrink-0 rounded bg-brand-100" />
        )}
        <div className="min-w-0">
          <p className="max-w-56 truncate font-medium text-brand-900" title={order.artwork.title}>
            {order.artwork.title}
          </p>
          <p className="max-w-56 truncate text-xs text-brand-600">{order.artwork.artistName}</p>
        </div>
      </div>
    ),
  };
}

export function orderCommonColumns<T extends ApiOrder>(
  t: TFunction,
  locale: string,
  side: 'buyer' | 'seller',
): GenericTableColumn<T>[] {
  return [
    {
      key: 'amount',
      header: t('orderColAmount'),
      render: (order) => (
        <div className="whitespace-nowrap">
          <p className="tabular-nums text-brand-900">{formatAmount(order.amount, order.currency)}</p>
          <p className="text-xs text-brand-500">
            {t(order.paymentMethod === 'BANK_TRANSFER' ? 'buyNowMethodTransfer' : 'buyNowMethodCard')}
          </p>
        </div>
      ),
    },
    {
      key: 'date',
      header: t('orderColDate'),
      render: (order) => <span className="whitespace-nowrap text-brand-700">{formatDateTime(order.createdAt, locale)}</span>,
    },
    {
      key: 'status',
      header: t('orderColStatus'),
      render: (order) => {
        const stage = orderStage(order);
        return (
          <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${ORDER_STAGE_TONE[stage]}`}>
            {t(orderStageKey(stage, side))}
          </span>
        );
      },
    },
    {
      key: 'shipment',
      header: t('orderColShipment'),
      render: (order) =>
        order.shipment ? (
          <div className="text-xs">
            <p className="text-brand-800">{order.shipment.carrierName}</p>
            <p className="font-mono text-brand-600">{order.shipment.trackingNumber}</p>
          </div>
        ) : (
          <span className="text-xs text-brand-400">—</span>
        ),
    },
  ];
}

// Filters of the order tables, sent to vea-api as-is (orders/order-filters.ts).
export type OrderListFilters = {
  stage?: OrderStage;
  paymentMethod?: ApiOrder['paymentMethod'];
  payout?: 'due' | 'paid';
};

export function orderListFilters(
  t: TFunction,
  side: 'buyer' | 'seller',
  { stages = ORDER_STAGES, payout = false }: { stages?: readonly OrderStage[]; payout?: boolean } = {},
): PagedListFilter<OrderListFilters>[] {
  const filters: PagedListFilter<OrderListFilters>[] = [
    {
      key: 'stage',
      label: t('orderColStatus'),
      options: stages.map((stage) => ({ value: stage, label: t(orderStageKey(stage, side)) })),
    },
    {
      key: 'paymentMethod',
      label: t('orderPaymentMethod'),
      options: [
        { value: 'CARD', label: t('buyNowMethodCard') },
        { value: 'BANK_TRANSFER', label: t('buyNowMethodTransfer') },
      ],
    },
  ];
  if (payout) {
    filters.push({
      key: 'payout',
      label: t('orderColPayout'),
      options: [
        { value: 'due', label: t('payoutDue') },
        { value: 'paid', label: t('payoutPaid') },
      ],
    });
  }
  return filters;
}
