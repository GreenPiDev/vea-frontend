/**
 * Whether an artwork counts as sold for display — drives the gallery-style
 * "red dot" (3D wall label, label modal, detail card, favorites). Either the
 * real SOLD status, or the artist's informal approval of an offer
 * (`hasApprovedOffer`, see vea-api's Offer.artistDecision) — the same rule
 * ArtworkDetailCard already used to block new offers, since the real status
 * may not have flipped yet.
 */
export function isArtworkSold(artwork: { status?: string; hasApprovedOffer?: boolean }): boolean {
  return artwork.status === 'SOLD' || artwork.hasApprovedOffer === true;
}
