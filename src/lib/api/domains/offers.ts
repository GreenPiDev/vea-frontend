// Offer creation + the read-only offer lists (buyer/seller/org-wide). The
// real Teklif -> Kabul -> ödeme state machine lives entirely on the backend
// (see vea-api/CLAUDE.md's "Offer modülü") — accept/pay/deliver/release
// management UI isn't built yet. `artistDecision` below is a separate,
// informal field (see setArtistDecision's comment) that never touches that
// state machine.
import { useMemo } from 'react';
import { useMutation, useQueryClient, type UseQueryOptions } from '@tanstack/react-query';
import { Paths } from '../paths';
import { patch, post } from '../client';
import { useApiGet, useApiGetList } from '../factory';
import type { ApiArtwork } from './artworks';

export type OfferStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'PAYMENT_HELD'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'RELEASED'
  | 'REJECTED'
  | 'CANCELLED';

export type ArtistDecision = 'APPROVED' | 'REJECTED';

/** OFFER: a negotiated bid. BUY_NOW: a direct purchase at the list price ("Hemen Al") — see domains/checkout.ts. */
export type OfferKind = 'OFFER' | 'BUY_NOW';

export interface ApiOffer {
  id: string;
  artworkId: string;
  buyerId: string;
  amount: number;
  currency: string;
  status: OfferStatus;
  /** Informal, artist-set signal — independent of `status`. Null = the artist hasn't decided yet. */
  artistDecision: ArtistDecision | null;
  commissionAmount: number | null;
  commissionTaxAmount: number | null;
  /** Purchases by card: the buyer's share of the card fee, charged on top of `amount` (absent/0 otherwise). */
  buyerFeeAmount?: number | null;
  createdAt: string;
  respondedAt: string | null;
  /** Set when the same buyer replaced this offer with a newer one while it was undecided (status is CANCELLED then). */
  supersededAt?: string | null;
  /** BUY_NOW is created ACCEPTED (the artwork is reserved while the buyer pays), PAYMENT_HELD once paid. */
  kind?: OfferKind;
  /** BUY_NOW only: the reservation is released after this unless the payment is confirmed. */
  paymentDeadline?: string | null;
  /** Purchases: the artwork's shippingDays when it was bought — the seller hands it to the carrier within this many business days of the payment. Null on bids. */
  shippingDays?: number | null;
  /** Present on GET /offers/mine/buying, /offers/mine/selling, and /offers/organization — the backend embeds it so a list can show a title/price without a second round-trip per offer. */
  artwork?: ApiArtwork;
  /** Present on GET /offers/organization (admin, org-wide) and on /offers/mine/selling (name/email only — shown in the artist's approve/reject confirmation modal). */
  buyer?: { id: string; email: string; name: string | null };
}

interface CreateOfferPayload {
  artworkId: string;
  amount: number;
}

// The nested `/artworks/:artworkId/offers` path doesn't fit Paths' flat
// base-path shape (same reasoning as useSetArtworkStatus's inline
// `${Paths.Artworks}/${id}/status` in domains/artworks.ts) — built here
// directly instead of adding a one-off entry to paths.ts.
export function useCreateOffer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ artworkId, amount }: CreateOfferPayload) =>
      post<ApiOffer>({ path: `/artworks/${artworkId}/offers`, payload: { amount } }),
    // The buyer's own offer list feeds the "your offer" block in the artwork card.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [Paths.OffersMineBuying] });
    },
    meta: { successKey: 'toastOfferCreateSuccess', errorKey: 'toastOfferCreateError' },
  });
}

// Replacing an open offer is a plain new offer on the same artwork: the
// backend cancels the buyer's own undecided one (supersededAt) and notifies
// the seller with OFFER_UPDATED — see OffersService.create. Same request as
// useCreateOffer, own toast copy.
export function useUpdateOffer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ artworkId, amount }: CreateOfferPayload) =>
      post<ApiOffer>({ path: `/artworks/${artworkId}/offers`, payload: { amount } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [Paths.OffersMineBuying] });
    },
    meta: { successKey: 'toastOfferUpdateSuccess', errorKey: 'toastOfferUpdateError' },
  });
}

// Buyer withdraws their own offer (PATCH /offers/:id/cancel). The backend
// refuses once the artist has decided — see canManageOffer.
export function useCancelOffer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (offerId: string) => patch<ApiOffer>({ path: `/offers/${offerId}/cancel` }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [Paths.OffersMineBuying] });
    },
    meta: { successKey: 'toastOfferCancelSuccess', errorKey: 'toastOfferCancelError' },
  });
}

/**
 * Whether the buyer can still update or cancel this offer: it's PENDING and
 * the artist hasn't recorded a decision (mirrors vea-api's OffersService
 * cancel/create rules — an approved offer marks the work sold, a rejected
 * one is closed).
 */
export function canManageOffer(offer: Pick<ApiOffer, 'status' | 'artistDecision'>): boolean {
  return offer.status === 'PENDING' && !offer.artistDecision;
}

export function useMyOffersAsBuyer(options?: { enabled?: boolean }) {
  return useApiGetList<ApiOffer>(Paths.OffersMineBuying, [Paths.OffersMineBuying], options);
}

/**
 * The buyer's live offer (bid) on one artwork: the newest one that wasn't
 * cancelled (a cancelled/superseded one is history). Direct purchases
 * (BUY_NOW) aren't bids and never count. Null if they have none.
 */
export function pickCurrentOffer(offers: ApiOffer[] | undefined, artworkId: string | undefined): ApiOffer | null {
  if (!offers || !artworkId) return null;
  let current: ApiOffer | null = null;
  for (const offer of offers) {
    if (offer.artworkId !== artworkId || offer.status === 'CANCELLED' || offer.kind === 'BUY_NOW') continue;
    if (!current || offer.createdAt > current.createdAt) current = offer;
  }
  return current;
}

export function useMyOfferForArtwork(artworkId: string | undefined, enabled: boolean) {
  const { data } = useMyOffersAsBuyer({ enabled: enabled && !!artworkId });
  return useMemo(() => pickCurrentOffer(data, artworkId), [data, artworkId]);
}

export function useMyOffersAsSeller() {
  return useApiGetList<ApiOffer>(Paths.OffersMineSelling);
}

// One-time, irreversible per product decision — see vea-api's
// OffersService.setArtistDecision. Invalidates both the seller's own list
// and the org-wide admin list, since the same offer row appears in both.
export function useSetArtistDecision() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ offerId, decision }: { offerId: string; decision: ArtistDecision }) =>
      patch<ApiOffer>({ path: `/offers/${offerId}/artist-decision`, payload: { decision } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [Paths.OffersMineSelling] });
    },
    meta: { successKey: 'toastOfferDecisionSuccess', errorKey: 'toastOfferDecisionError' },
  });
}

/**
 * One offer the user is party to (GET /offers/:id). `refetchInterval` lets
 * the payment result page poll while a purchase is still being confirmed.
 */
export function useOffer(offerId: string | null, options?: { refetchInterval?: UseQueryOptions<ApiOffer>['refetchInterval'] }) {
  return useApiGet<ApiOffer>(`/offers/${offerId}`, ['/offers', offerId], {
    enabled: !!offerId,
    staleTime: 0,
    retry: false,
    refetchInterval: options?.refetchInterval,
  });
}
