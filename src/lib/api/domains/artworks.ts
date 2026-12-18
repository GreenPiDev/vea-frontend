// Artwork CRUD, built on the generic factory (same shape as
// domains/exhibitions.ts) plus one hand-written mutation for the
// dedicated status endpoint (PATCH /artworks/:id/status), which the
// generic `update` (a full PATCH /artworks/:id) doesn't cover.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Paths } from '../paths';
import { patch, postFormData } from '../client';
import { useApiGet, useApiGetList, useApiGetPaged, useApiMutations } from '../factory';
import type { ListQueryParams } from '../paged';

export interface ApiArtistArtworkStats {
  artworkId: string;
  title: string;
  viewCount: number;
  /** Null if the artwork isn't currently placed in any exhibition. */
  exhibition: { id: string; title: string; totalVisitors: number } | null;
}

export type ArtworkCategory = 'PAINTING' | 'SCULPTURE' | 'PHOTOGRAPHY' | 'OTHER';
export type ArtworkOrientation = 'PORTRAIT' | 'LANDSCAPE' | 'SQUARE';
export type ArtworkConditionStatus = 'ORIGINAL' | 'RESTORED' | 'DAMAGED' | 'OTHER';
export type ArtworkStatus = 'DRAFT' | 'LISTED' | 'IN_EXHIBITION' | 'SOLD' | 'ARCHIVED';
export type OwnerSettableArtworkStatus = 'DRAFT' | 'LISTED';

export interface ApiArtwork {
  id: string;
  artistProfileId: string;
  title: string;
  /** Free-text override of the displayed artist name for this artwork — separate from artistProfile.displayName (see backend's ArtistDisplayName comment on the Artwork model). Required. */
  artistDisplayName: string;
  technique: string | null;
  yearCreated: number | null;
  heightCm: number;
  widthCm: number;
  orientation: ArtworkOrientation;
  /** Whether the artist's uploaded image already shows its own physical frame — false means the 3D scene adds a default modern-black frame mesh (see components/3d/backendAdapter.ts's toRenderableArtwork), and the detail card says "unframed"/"framed" either way (ArtworkDetailCard.tsx). */
  framed: boolean;
  story: string | null;
  conditionStatus: ArtworkConditionStatus | null;
  conditionNotes: string | null;
  note: string | null;
  category: ArtworkCategory;
  priceAmount: number;
  /** Whole-percent cap (0-100) on how far a buyer's offer may undercut priceAmount, artist-set per artwork. Null = no floor. Enforced by the backend (OffersService.create), not just a frontend hint — ArtworkDetailCard.tsx's disabled-button/warning is a UX convenience on top of that. */
  maxDiscountPercent: number | null;
  /** Most business days the seller takes to hand the work to the carrier once paid (vea-api default 3). Copied onto the order when bought. */
  shippingDays: number;
  currency: string;
  imageUrl: string;
  model3dUrl: string | null;
  status: ArtworkStatus;
  createdAt: string;
  /** Only present when the backend embeds it (e.g. GET /exhibitions/:id's artworkLinks[].artwork, or GET /artworks for a curator's cross-artist picker) — not returned by /artworks/mine. Backend includes the full ArtistProfile row; `userId` lets the offer UI tell whether the current viewer owns this artwork. */
  artistProfile?: { displayName: string; userId: string };
  /** Which exhibition(s), if any, this artwork is currently placed in. Present on GET /artworks/mine (with exhibition.status) and GET /artworks/organization (id+title only, no status) — the latter lets ExhibitionArtworkPlacement.tsx's picker gray out an artwork already placed in a *different* exhibition instead of silently omitting it. */
  exhibitionLinks?: { exhibition: { id: string; title: string; status?: 'DRAFT' | 'ACTIVE' | 'ENDED' } }[];
  /** Only present on GET /artworks/mine — the artist's own still-PENDING removal request, if any (at most one per artwork+exhibition, see ArtworkRemovalRequestsService). */
  removalRequests?: { id: string; status: 'PENDING'; exhibitionId: string }[];
  /** Present on GET /artworks/:id and GET /exhibitions/:id's artworkLinks[].artwork — true once the artist has recorded an informal artistDecision: 'APPROVED' on some offer for this artwork (see Offer.artistDecision). Sold in practice even though the real Artwork.status/Offer.status may still say otherwise; the backend also rejects new offers once this is true. */
  hasApprovedOffer?: boolean;
  /** Only on GET /artworks/:id — the live exhibition the work can be seen in, if any. */
  exhibition?: { id: string; title: string } | null;
  /** Present on GET /artworks/mine and GET /artworks/organization — how many users have favorited this artwork (anonymous count; the artist never learns who). */
  _count?: { favorites: number };
}

// GET /artworks/mine — server-side paginated; `search` and `status` cover all
// of the seller's works, not just the page on screen.
export function useMyArtworks(params: ListQueryParams) {
  return useApiGetPaged<ApiArtwork>(Paths.ArtworksMine, [Paths.ArtworksMine, 'list'], params);
}

// GET /artworks/mine/:id — the edit page's single work.
export function useMyArtwork(id: string | undefined) {
  return useApiGet<ApiArtwork>(`${Paths.ArtworksMine}/${id}`, [Paths.ArtworksMine, 'detail', id], {
    enabled: Boolean(id),
    retry: false,
  });
}

// GET /artworks/mine/stats — ArtistPanel's "İstatistikler": per-artwork
// view counts, plus (when placed) that exhibition's all-time visitor total.
export function useArtistStats() {
  return useApiGetList<ApiArtistArtworkStats>(
    `${Paths.ArtworksMine}/stats`,
    [Paths.ArtworksMine, 'stats'],
  );
}

/** A card on the "Eserler" page. */
export type ApiCatalogArtwork = Pick<
  ApiArtwork,
  | 'id'
  | 'title'
  | 'artistDisplayName'
  | 'technique'
  | 'yearCreated'
  | 'heightCm'
  | 'widthCm'
  | 'category'
  | 'priceAmount'
  | 'currency'
  | 'imageUrl'
> & {
  hasApprovedOffer: boolean;
  /** Roughly what it costs in TRY today (minor units) — only for works priced in another currency. */
  approxTryAmount?: number | null;
  exhibition: { id: string; title: string } | null;
};

// GET /artworks/catalog — public: every work on show, sold ones last.
export function useArtworkCatalog(params: ListQueryParams) {
  return useApiGetPaged<ApiCatalogArtwork>(Paths.ArtworksCatalog, [Paths.ArtworksCatalog], params);
}

// GET /artworks/:id — public; 404s a draft or archived work.
export function useArtwork(id: string) {
  return useApiGet<ApiArtwork>(`${Paths.Artworks}/${id}`, [Paths.Artworks, 'detail', id], { retry: false });
}

// GET /artworks — fully public list (LISTED/IN_EXHIBITION only), no
// organization scoping. Not used by any screen: the "Eserler" page needs
// search and paging (useArtworkCatalog).
export function usePublicArtworks() {
  return useApiGetList<ApiArtwork>(Paths.Artworks);
}

// GET /artworks/organization — the curator panel's actual artwork picker
// for placement (cross-artist curation *within their own org's roster*
// only, since artists now belong to an Organization via curator invite).
export function useOrganizationArtworks() {
  return useApiGetList<ApiArtwork>(`${Paths.Artworks}/organization`, [Paths.Artworks, 'organization']);
}

export function useArtworkMutations() {
  return useApiMutations<ApiArtwork>(Paths.Artworks, [Paths.ArtworksMine], {
    create: { successKey: 'toastArtworkCreateSuccess', errorKey: 'toastArtworkCreateError' },
    update: { successKey: 'toastArtworkUpdateSuccess', errorKey: 'toastArtworkUpdateError' },
    remove: { successKey: 'toastArtworkDeleteSuccess', errorKey: 'toastArtworkDeleteError' },
  });
}

// POST /artworks/upload-image (multipart) — the server compresses the image
// (2048 px WEBP), stores it in R2 under the caller's own folder
// (VEA/<env>/artworks/<slugified-artist-name>) and hands back a proxied
// file URL the caller submits as ApiArtwork.imageUrl in a normal
// create/update call. Doesn't touch any Artwork row itself, so no cache to
// invalidate here.
export function useUploadArtworkImage() {
  return useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return postFormData<{ url: string }>(`${Paths.Artworks}/upload-image`, formData);
    },
    // Eser oluşturma/güncellemenin bir ön-adımı — kendi başarı/hata toast'ı
    // kullanıcıya gösterilmez, asıl eser mutasyonununki yeterli (bkz. main.tsx'teki
    // global MutationCache, meta.silentToast'ı kontrol ediyor).
    meta: { silentToast: true },
  });
}

export function useSetArtworkStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: OwnerSettableArtworkStatus }) =>
      patch<ApiArtwork>({ path: `${Paths.Artworks}/${id}/status`, payload: { status } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [Paths.ArtworksMine] }),
    meta: { successKey: 'toastArtworkStatusUpdateSuccess', errorKey: 'toastArtworkStatusUpdateError' },
  });
}

// PATCH /artworks/:id/unarchive — reactivates an ARCHIVED artwork back to
// LISTED. Never touches exhibition placement (an ARCHIVED artwork can't
// have a live ExhibitionArtwork link, see the backend's comment on
// ArtworksService.unarchive) — the artist has to place it in a show again
// themselves.
export function useUnarchiveArtwork() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => patch<ApiArtwork>({ path: `${Paths.Artworks}/${id}/unarchive` }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [Paths.ArtworksMine] }),
    meta: { successKey: 'toastArtworkUnarchiveSuccess', errorKey: 'toastArtworkUnarchiveError' },
  });
}
