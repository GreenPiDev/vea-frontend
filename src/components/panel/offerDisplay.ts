import { currentIntlLocale } from '../../lib/i18n';
import type { OfferKind, OfferStatus } from '../../lib/api/domains/offers';

// Shared offer presentation for panel tables (OrgOfferTable, the SUPERADMIN
// organization detail page, ...) — one place for the status labels, money
// formatting (and ArtistDecisionBadge.tsx for the badge) so the screens
// can't drift apart.

export const OFFER_STATUS_KEYS: Record<OfferStatus, string> = {
  PENDING: 'offerStatusPending',
  ACCEPTED: 'offerStatusAccepted',
  PAYMENT_HELD: 'offerStatusPaymentHeld',
  SHIPPED: 'offerStatusShipped',
  DELIVERED: 'offerStatusDelivered',
  RELEASED: 'offerStatusReleased',
  REJECTED: 'offerStatusRejected',
  CANCELLED: 'offerStatusCancelled',
};

// A direct purchase ("Hemen Al") reads differently at the steps where it
// isn't a bid: ACCEPTED is "awaiting payment", CANCELLED "payment not
// completed", PAYMENT_HELD "paid". Delivery/release read as for any offer.
const BUY_NOW_STATUS_KEYS: Partial<Record<OfferStatus, string>> = {
  ACCEPTED: 'offerStatusBuyNowAwaitingPayment',
  PAYMENT_HELD: 'offerStatusBuyNowPaid',
  CANCELLED: 'offerStatusBuyNowNotCompleted',
};

/**
 * Label key for an offer's status — a CANCELLED offer the buyer replaced
 * reads "updated by buyer", not a plain cancel; a direct purchase uses
 * purchase wording (BUY_NOW_STATUS_KEYS).
 */
export function offerStatusKey(offer: { status: OfferStatus; supersededAt?: string | null; kind?: OfferKind }): string {
  if (offer.kind === 'BUY_NOW') return BUY_NOW_STATUS_KEYS[offer.status] ?? OFFER_STATUS_KEYS[offer.status];
  return offer.status === 'CANCELLED' && offer.supersededAt ? 'offerStatusSuperseded' : OFFER_STATUS_KEYS[offer.status];
}

/** Amounts are minor units (kuruş/cent) from the API. */
export function formatAmount(amount: number, currency: string): string {
  return new Intl.NumberFormat(currentIntlLocale(), { style: 'currency', currency }).format(amount / 100);
}
