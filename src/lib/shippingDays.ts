// Limits on Artwork.shippingDays — the most business days the seller takes to
// hand a sold work to the carrier once paid. Mirrors vea-api's
// src/common/shipping-days.ts by hand (separate repos, same caveat as
// currencies.ts) — the backend DTO rejects anything outside them, this copy
// only lets the form refuse it before the request.
export const DEFAULT_SHIPPING_DAYS = 3;
export const MIN_SHIPPING_DAYS = 1;
export const MAX_SHIPPING_DAYS = 30;

/** Form input value → whether it can be saved (a whole number of business days within the limits). */
export function isValidShippingDaysInput(raw: string): boolean {
  const value = raw.trim();
  if (value === '') return false;
  const n = Number(value);
  return Number.isInteger(n) && n >= MIN_SHIPPING_DAYS && n <= MAX_SHIPPING_DAYS;
}
