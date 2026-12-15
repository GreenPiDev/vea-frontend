/**
 * Largest offer vea-api accepts, in minor units — mirrors CreateOfferDto's
 * `@Max(Number.MAX_SAFE_INTEGER)` (a bigger JSON number loses precision when
 * parsed). Keep in sync by hand, same as currencies.ts.
 */
export const MAX_OFFER_AMOUNT_MINOR = Number.MAX_SAFE_INTEGER;

/** Major-unit amount → minor units the API takes. */
export function toMinorUnits(major: number): number {
  return Math.round(major * 100);
}

/** True when the entered major-unit amount is beyond what the API can store. */
export function isOfferAmountTooLarge(major: number): boolean {
  return !Number.isFinite(major) || toMinorUnits(major) > MAX_OFFER_AMOUNT_MINOR;
}

/** The largest acceptable offer in major units (for the error message). */
export const MAX_OFFER_AMOUNT_MAJOR = Math.floor(MAX_OFFER_AMOUNT_MINOR) / 100;

/**
 * Lowest offer the API accepts on an artwork, in minor units — mirrors
 * vea-api's `minimumOfferAmount` (commission.ts): ⌈price × (100 − pct) / 100⌉,
 * in integer steps so it can't land a cent off through float error.
 * Null when the artist set no discount limit.
 */
export function minimumOfferAmountMinor(priceAmount: number, maxDiscountPercent: number | null): number | null {
  if (maxDiscountPercent == null) return null;
  return Math.ceil((priceAmount * (100 - maxDiscountPercent)) / 100);
}
