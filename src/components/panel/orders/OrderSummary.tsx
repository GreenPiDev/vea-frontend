import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ApiOrder } from '../../../lib/api/domains/orders';
import { ORDER_STAGE_TONE, orderStage, orderStageKey } from '../../../lib/orderDisplay';
import { formatAmount } from '../offerDisplay';
import { formatDate } from '../orgDetailFormat';

/** The head of an order card — artwork, price, date, status — shared by the buyer's and seller's lists. */
export default function OrderSummary({
  order,
  side,
  children,
}: {
  order: ApiOrder;
  side: 'buyer' | 'seller';
  /** Extra lines under the title (e.g. the artist's share). */
  children?: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const stage = orderStage(order);
  return (
    <div className="flex gap-4">
      {order.artwork.imageUrl ? (
        <img src={order.artwork.imageUrl} alt="" loading="lazy" className="h-20 w-20 shrink-0 rounded-md object-cover" />
      ) : (
        <div className="h-20 w-20 shrink-0 rounded-md bg-brand-100" />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate font-semibold text-brand-950" title={order.artwork.title}>
              {order.artwork.title}
            </p>
            <p className="truncate text-sm text-brand-600">{order.artwork.artistName}</p>
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${ORDER_STAGE_TONE[stage]}`}>
            {t(orderStageKey(stage, side))}
          </span>
        </div>
        <p className="mt-1 text-sm text-brand-700">
          <span className="font-medium tabular-nums text-brand-900">{formatAmount(order.amount, order.currency)}</span>
          <span className="text-brand-500">
            {' · '}
            {t('orderDate', { date: formatDate(order.createdAt, i18n.language) })}
          </span>
        </p>
        {children}
      </div>
    </div>
  );
}
