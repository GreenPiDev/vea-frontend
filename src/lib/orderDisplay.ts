import type { ApiOrder } from './api/domains/orders';

// How an order reads in the panels — one place for the status label, its
// colour, and which actions it offers, so buyer/artist/gallery lists agree.

export const ORDER_STAGES = ['awaitingPayment', 'toShip', 'shipped', 'delivered', 'refunded', 'cancelled'] as const;
// vea-api's orders/order-filters.ts mirrors orderStage() for the tables' status filter — keep them in sync.
export type OrderStage = (typeof ORDER_STAGES)[number];

export function orderStage(order: Pick<ApiOrder, 'status' | 'refunded'>): OrderStage {
  if (order.refunded) return 'refunded';
  switch (order.status) {
    // Only a bank transfer is listed while ACCEPTED (a card checkout settles in minutes).
    case 'ACCEPTED':
      return 'awaitingPayment';
    case 'PAYMENT_HELD':
      return 'toShip';
    case 'SHIPPED':
      return 'shipped';
    case 'DELIVERED':
    case 'RELEASED':
      return 'delivered';
    default:
      return 'cancelled';
  }
}

/** Label key — "to ship" reads as "being prepared" to the buyer and "to ship" to the seller. */
export function orderStageKey(stage: OrderStage, side: 'buyer' | 'seller'): string {
  switch (stage) {
    case 'awaitingPayment':
      return 'orderStageAwaitingTransfer';
    case 'toShip':
      return side === 'buyer' ? 'orderStagePreparing' : 'orderStageToShip';
    case 'shipped':
      return 'orderStageShipped';
    case 'delivered':
      return 'orderStageDelivered';
    case 'refunded':
      return 'orderStageRefunded';
    default:
      return 'orderStageCancelled';
  }
}

export const ORDER_STAGE_TONE: Record<OrderStage, string> = {
  awaitingPayment: 'bg-violet-100 text-violet-900',
  toShip: 'bg-amber-100 text-amber-900',
  shipped: 'bg-sky-100 text-sky-900',
  delivered: 'bg-green-100 text-green-800',
  refunded: 'bg-brand-100 text-brand-700',
  cancelled: 'bg-brand-100 text-brand-700',
};

/** Seller side: ship (or correct the tracking) until delivery. */
export function canShip(order: Pick<ApiOrder, 'status' | 'refunded'>): boolean {
  const stage = orderStage(order);
  return stage === 'toShip' || stage === 'shipped';
}

/** Gallery admin: cancel + refund only before shipping. */
export function canRefund(order: Pick<ApiOrder, 'status' | 'refunded'>): boolean {
  return orderStage(order) === 'toShip';
}

/** Buyer: "Teslim aldım" once it's on its way. */
export function canConfirmDelivery(order: Pick<ApiOrder, 'status' | 'refunded'>): boolean {
  return orderStage(order) === 'shipped';
}

/** Gallery admin: a bank transfer still to confirm (or drop). */
export function isAwaitingTransfer(order: Pick<ApiOrder, 'status' | 'refunded' | 'paymentMethod'>): boolean {
  return order.paymentMethod === 'BANK_TRANSFER' && orderStage(order) === 'awaitingPayment';
}

export type PayoutStage = 'notYet' | 'due' | 'paid';

/** The artist's payout: due once the order is completed, until the gallery records it. */
export function payoutStage(order: { status: ApiOrder['status']; refunded: boolean; payout?: unknown }): PayoutStage {
  if (order.payout) return 'paid';
  return order.status === 'RELEASED' && !order.refunded ? 'due' : 'notYet';
}

/** "Ada Yılmaz\nModa Cad. No:1\n34710 Kadıköy / İstanbul\nTürkiye" — for the address block and its copy button. */
export function formatAddress(address: NonNullable<ApiOrder['shippingAddress']>): string {
  const cityLine = [address.zipCode, address.city].filter(Boolean).join(' ');
  return [address.contactName, address.address, cityLine, address.country].filter(Boolean).join('\n');
}
