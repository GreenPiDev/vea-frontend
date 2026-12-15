import { currentIntlLocale } from '../../lib/i18n';
import type { OfferStatus } from '../../lib/api/domains/offers';

// Shared offer presentation for panel tables (OrgOfferTable, the SUPERADMIN
// organization detail page, ...) — one place for the status labels, money
// formatting (and ArtistDecisionBadge.tsx for the badge) so the screens
// can't drift apart.

export const OFFER_STATUS_KEYS: Record<OfferStatus, string> = {
  PENDING: 'offerStatusPending',
  ACCEPTED: 'offerStatusAccepted',
  PAYMENT_HELD: 'offerStatusPaymentHeld',
  DELIVERED: 'offerStatusDelivered',
  RELEASED: 'offerStatusReleased',
  REJECTED: 'offerStatusRejected',
  CANCELLED: 'offerStatusCancelled',
};

/** Label key for an offer's status — a CANCELLED offer the buyer replaced reads "updated by buyer", not a plain cancel. */
export function offerStatusKey(offer: { status: OfferStatus; supersededAt?: string | null }): string {
  return offer.status === 'CANCELLED' && offer.supersededAt ? 'offerStatusSuperseded' : OFFER_STATUS_KEYS[offer.status];
}

/** Amounts are minor units (kuruş/cent) from the API. */
export function formatAmount(amount: number, currency: string): string {
  return new Intl.NumberFormat(currentIntlLocale(), { style: 'currency', currency }).format(amount / 100);
}
