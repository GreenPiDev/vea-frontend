import type { OfferStatus } from './api/domains/offers';

// /payment/result — where vea-api's iyzico callback sends the buyer's browser
// (`?offerId=…`, or `?error=unknown` for a token it never issued). The page
// doesn't trust the URL: it reads the offer's real state from the API.

export type PaymentResultPhase =
  | 'login' // the token in this browser is gone — sign in to see the result
  | 'loading'
  | 'success' // paid; the artwork is theirs
  | 'pending' // still ACCEPTED — the backend is settling it (or fraud review)
  | 'slow' // still pending after POLL_TIMEOUT_MS — they'll get a notification
  | 'failed' // the payment didn't go through; the reservation was released
  | 'unknown'; // no / unknown offer, or not theirs

/** How long the page polls a still-pending purchase before telling the buyer to wait for a notification. */
export const POLL_TIMEOUT_MS = 60_000;
export const POLL_INTERVAL_MS = 2_000;

const PAID: OfferStatus[] = ['PAYMENT_HELD', 'SHIPPED', 'DELIVERED', 'RELEASED'];

export function paymentResultPhase(input: {
  offerId: string | null;
  authLoading: boolean;
  isAuthenticated: boolean;
  offerLoading: boolean;
  offerError: boolean;
  status: OfferStatus | undefined;
  timedOut: boolean;
}): PaymentResultPhase {
  if (!input.offerId) return 'unknown';
  if (input.authLoading) return 'loading';
  if (!input.isAuthenticated) return 'login';
  if (input.offerError) return 'unknown';
  if (input.offerLoading || !input.status) return 'loading';
  if (PAID.includes(input.status)) return 'success';
  if (input.status === 'ACCEPTED') return input.timedOut ? 'slow' : 'pending';
  return 'failed';
}
