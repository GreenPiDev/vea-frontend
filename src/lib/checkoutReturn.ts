// Where to send the buyer after iyzico: the payment is a full-page round trip
// (vea → iyzico → vea-api callback → /payment/result), so the exhibition they
// bought from is remembered in sessionStorage — same tab, gone with it.

const KEY = 'vea.checkoutReturn';

export interface CheckoutReturn {
  /** In-app path to go back to, e.g. /exhibition/<id>. */
  path: string;
  /** The purchase this was saved for — a stale entry from another purchase is ignored. */
  offerId: string;
}

export function saveCheckoutReturn(entry: CheckoutReturn, storage: Storage = sessionStorage): void {
  try {
    storage.setItem(KEY, JSON.stringify(entry));
  } catch {
    // Private mode / quota — the result page falls back to /home.
  }
}

/** The saved return path for this purchase, or null. Only in-app paths are honoured. */
export function readCheckoutReturn(offerId: string | null, storage: Storage = sessionStorage): string | null {
  if (!offerId) return null;
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const entry = JSON.parse(raw) as Partial<CheckoutReturn>;
    if (entry.offerId !== offerId || typeof entry.path !== 'string') return null;
    // Never an open redirect: a same-origin absolute path only.
    return entry.path.startsWith('/') && !entry.path.startsWith('//') ? entry.path : null;
  } catch {
    return null;
  }
}
