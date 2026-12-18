// Example domain module built on the generic factory (./lib/api/factory.ts).
// This is the reference pattern for wiring up any other resource
// (artworks, offers, artist-profiles): a `Paths` entry + a couple of typed
// hooks. Not a copy of `components/3d/exhibitions.ts` — that file is static
// local 3D-scene demo data with no backend involvement; this one talks to
// vea-api's real /exhibitions REST endpoints.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Paths } from '../paths';
import { useApiGet, useApiGetList, useApiMutations } from '../factory';
import { patch, post, remove } from '../client';
import type { ApiArtwork } from './artworks';
import type { ApiExhibitionTemplate, CeilingLightPoint, OutdoorView, WindowPlacementData } from './exhibitionTemplates';

// Mirrors vea-api's src/exhibitions/dto/scene-config.dto.ts discriminated
// union (keep the two in sync by hand, same cross-repo caveat as
// SOCKET_EVENTS). "template" points at an organization's backend
// ExhibitionTemplate by id; "custom" is a user-drawn room.
export interface TemplateSceneConfig {
  kind: 'template';
  templateId: string;
}

export interface CustomSceneConfig {
  kind: 'custom';
  cells: { x: number; z: number }[];
  wallHeight: number;
  wallColor: string;
  floorColor: string;
  ceilingColor: string;
  textureIds?: { floor?: string; wall?: string; ceiling?: string };
  spawn: { x: number; z: number; yaw: number };
  /** Curator-placed ceiling fixtures (CeilingLightEditor.tsx). Omitted/empty falls back to galleryLayout.ts's auto-generated grid. */
  ceilingLights?: CeilingLightPoint[];
  /** Windows (WindowEditor.tsx) and the view through them. Omitted = a closed room. */
  windows?: WindowPlacementData[];
  outdoor?: OutdoorView;
}

export type ApiSceneConfig = TemplateSceneConfig | CustomSceneConfig;

// Mirrors vea-api's src/exhibitions/dto/position-data.dto.ts. `order`
// deliberately isn't in here — it's ExhibitionArtwork's own top-level
// column/field, see ApiExhibitionArtwork below.
export interface ArtworkPositionData {
  wallRunId: string;
  /** Curator-set hang-center height override, in meters from the floor. Falls back to placeArtworksAlongWall()'s fixed floor-clearance formula when unset. */
  heightY?: number;
  /** Curator-set position along the wall run (0..1 of its length, artwork center) — set by dragging in the floor plan. Unset = evenly spaced slot. */
  alongFraction?: number;
}

export interface ApiExhibitionArtwork {
  id: string;
  exhibitionId: string;
  artworkId: string;
  positionData: ArtworkPositionData | null;
  order: number | null;
  artwork: ApiArtwork;
}

export interface ApiExhibition {
  id: string;
  curatorUserId: string;
  title: string;
  description: string | null;
  startDate: string;
  endDate: string;
  status: 'DRAFT' | 'ACTIVE' | 'ENDED';
  sceneConfig: ApiSceneConfig | null;
  /** Curator-set cap on how many artworks may ever be placed at once. Null/unset = unlimited. */
  maxArtworks: number | null;
  createdAt: string;
  /** Soft-delete marker (see vea-api's Exhibition.deletedAt comment) — null = visible, set = "Kaldırıldı" (curator's own table shows it grayed out behind the includeRemoved toggle; public/other-org views never see it at all). */
  deletedAt?: string | null;
  /** Optional "solo show" artist, set at creation — see vea-api's Exhibition.artistProfileId comment. Null = mixed/group exhibition, artwork placement offers every org artist same as before this field existed. */
  artistProfileId?: string | null;
  /** Only present on GET /exhibitions/mine (findOwn's include) — the resolved artist for the table/placement filter. */
  artistProfile?: { id: string; displayName: string } | null;
  /** Only present on GET /exhibitions/mine (findOwn's include) — how many artworks are currently placed, for ExhibitionList.tsx's "Eser Sayısı" column. */
  _count?: { artworkLinks: number };
  /** Only present on GET /exhibitions/:id (findOneForView) — list endpoints (usePublicExhibitions/useMyExhibitions) don't include it. */
  artworkLinks?: ApiExhibitionArtwork[];
  /** Only present on GET /exhibitions/:id and GET /exhibitions/mine/:id — resolved when sceneConfig.kind==='template' (the template's ExhibitionTemplate). See backendAdapter.ts's adaptApiExhibition. */
  exhibitionTemplate?: ApiExhibitionTemplate | null;
  /**
   * Curator-chosen "kapak eseri" (ExhibitionArtworkPlacement.tsx's "Kapak
   * Yap" button, via useSetExhibitionCoverArtwork below) — which placed
   * artwork's imageUrl ExhibitionSelectCard.tsx shows as the homepage
   * card's background. Null/unset = no explicit choice; the card falls
   * back to artworkLinks[0] (whatever order the backend returns). Must
   * reference an artwork currently placed in this exhibition — backend's
   * responsibility to enforce/clear on removal, not re-validated here.
   */
  coverArtworkId?: string | null;
}

export function usePublicExhibitions() {
  return useApiGetList<ApiExhibition>(Paths.Exhibitions);
}

export function useExhibition(id: string) {
  return useApiGet<ApiExhibition>(`${Paths.Exhibitions}/${id}`, [Paths.Exhibitions, id], {
    enabled: Boolean(id),
  });
}

// includeRemoved=false (default) is what ExhibitionList.tsx's table shows
// until the curator toggles "Kaldırılan sergileri göster"; ExhibitionStatsList.tsx
// always passes true so a soft-deleted exhibition never drops out of stats.
export function useMyExhibitions(includeRemoved = false) {
  const path = includeRemoved ? `${Paths.ExhibitionsMine}?includeRemoved=true` : Paths.ExhibitionsMine;
  return useApiGetList<ApiExhibition>(path, [Paths.ExhibitionsMine, { includeRemoved }]);
}

// GET /exhibitions/mine/:id — owner-only full detail (any status, including
// DRAFT — unlike useExhibition/findOneForView, which 404s a DRAFT even for
// its owner). Needed so an artist can place artworks before ever
// publishing, see vea-api/CLAUDE.md's Faz 3d note.
export function useOwnExhibition(id: string) {
  return useApiGet<ApiExhibition>(`${Paths.ExhibitionsMine}/${id}`, [Paths.ExhibitionsMine, id], {
    enabled: Boolean(id),
  });
}

// SUPERADMIN preview (organization detail page → "Görüntüle"): any
// organization's exhibition in any status, same detail shape as
// useOwnExhibition so ExhibitionPreviewContent renders it unchanged.
export function useSuperAdminExhibition(id: string) {
  return useApiGet<ApiExhibition>(`${Paths.ExhibitionsAdmin}/${id}`, [Paths.ExhibitionsAdmin, id], {
    enabled: Boolean(id),
  });
}

export function useExhibitionMutations() {
  return useApiMutations<ApiExhibition>(Paths.Exhibitions, [Paths.ExhibitionsMine], {
    create: { successKey: 'toastExhibitionCreateSuccess', errorKey: 'toastExhibitionCreateError' },
    update: { successKey: 'toastExhibitionUpdateSuccess', errorKey: 'toastExhibitionUpdateError' },
    remove: { successKey: 'toastExhibitionDeleteSuccess', errorKey: 'toastExhibitionDeleteError' },
  });
}

// Dedicated PATCH /exhibitions/:id/status endpoint — DRAFT<->ACTIVE->ENDED
// (ACTIVE->DRAFT, "Yayından Kaldır", added 2026-09-02; ENDED stays terminal)
// — not covered by the generic `update` mutation above, same pattern as
// artworks.ts's useSetArtworkStatus.
export function useSetExhibitionStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'ENDED' | 'DRAFT' }) =>
      patch<ApiExhibition>({ path: `${Paths.Exhibitions}/${id}/status`, payload: { status } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [Paths.ExhibitionsMine] });
      // DRAFT->ACTIVE/ACTIVE->ENDED/ACTIVE->DRAFT all change what the public
      // list (GET /exhibitions) returns — without this the gallery selector
      // can keep showing stale visibility for up to its 60s staleTime after
      // a publish/unpublish, in the same browser tab that just did it.
      queryClient.invalidateQueries({ queryKey: [Paths.Exhibitions] });
    },
    meta: { successKey: 'toastExhibitionStatusUpdateSuccess', errorKey: 'toastExhibitionStatusUpdateError' },
  });
}

// PATCH /exhibitions/:id/restore — undoes remove()'s soft delete (clears
// deletedAt). Only meaningful from the curator table's "Kaldırılan
// sergileri göster" view, where a removed row's action becomes "Geri Getir"
// instead of the usual place/status/delete controls.
export function useRestoreExhibition() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      patch<ApiExhibition>({ path: `${Paths.Exhibitions}/${id}/restore`, payload: {} }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [Paths.ExhibitionsMine] });
      queryClient.invalidateQueries({ queryKey: [Paths.Exhibitions] });
    },
    meta: { successKey: 'toastExhibitionRestoreSuccess', errorKey: 'toastExhibitionRestoreError' },
  });
}

// POST/DELETE /exhibitions/:id/artworks(/:artworkId) — wall placement
// mutations for Faz 3d's panel screen. All three invalidate both the
// owner-detail query (useOwnExhibition, so the panel's wall list refetches)
// and the public view-detail query (useExhibition — an artist previewing
// their own live gallery in the same tab right after editing placement
// would otherwise see stale positions for up to that query's staleTime,
// same class of bug as the earlier useSetExhibitionStatus staleness fix).
function invalidateExhibitionQueries(queryClient: ReturnType<typeof useQueryClient>, exhibitionId: string) {
  queryClient.invalidateQueries({ queryKey: [Paths.ExhibitionsMine, exhibitionId] });
  queryClient.invalidateQueries({ queryKey: [Paths.Exhibitions, exhibitionId] });
  // Adding/removing a placement changes each artwork's own exhibitionLinks
  // (ApiArtwork.exhibitionLinks, read by useOrganizationArtworks) — without
  // this, ExhibitionArtworkPlacement.tsx's "Eser Ekle" picker keeps treating
  // a just-removed artwork as still placed until a full page refresh.
  queryClient.invalidateQueries({ queryKey: [Paths.Artworks, 'organization'] });
}

export function useAddExhibitionArtwork(exhibitionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { artworkId: string; positionData: ArtworkPositionData; order: number }) =>
      post<ApiExhibitionArtwork>({ path: `${Paths.Exhibitions}/${exhibitionId}/artworks`, payload }),
    onSuccess: () => invalidateExhibitionQueries(queryClient, exhibitionId),
    meta: { successKey: 'toastExhibitionArtworkAddSuccess', errorKey: 'toastExhibitionArtworkAddError' },
  });
}

// PATCH /exhibitions/:id/artworks/:artworkId — used to let the curator
// adjust an already-placed artwork's positionData (currently: heightY hang
// override) without removing and re-adding it.
export function useUpdateExhibitionArtworkLink(exhibitionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ artworkId, positionData }: { artworkId: string; positionData: ArtworkPositionData }) =>
      patch<ApiExhibitionArtwork>({
        path: `${Paths.Exhibitions}/${exhibitionId}/artworks/${artworkId}`,
        payload: { positionData },
      }),
    onSuccess: () => invalidateExhibitionQueries(queryClient, exhibitionId),
    meta: { successKey: 'toastExhibitionArtworkUpdateSuccess', errorKey: 'toastExhibitionArtworkUpdateError' },
  });
}

// PATCH /exhibitions/:id — reuses the generic exhibition-update endpoint
// (same one useExhibitionMutations().update hits) but with its own
// invalidation: that generic hook only invalidates the curator's list
// query, not the owner/public detail queries ExhibitionArtworkPlacement.tsx
// and ExhibitionSelectCard.tsx actually read coverArtworkId from — without
// this, "Kapak Yap" would save but the card wouldn't pick it up until the
// detail query's staleTime passed.
export function useSetExhibitionCoverArtwork(exhibitionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (coverArtworkId: string | null) =>
      patch<ApiExhibition>({ path: `${Paths.Exhibitions}/${exhibitionId}`, payload: { coverArtworkId } }),
    onSuccess: () => invalidateExhibitionQueries(queryClient, exhibitionId),
    meta: { successKey: 'toastExhibitionCoverUpdateSuccess', errorKey: 'toastExhibitionCoverUpdateError' },
  });
}

export function useRemoveExhibitionArtwork(exhibitionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (artworkId: string) =>
      remove<void>({ path: `${Paths.Exhibitions}/${exhibitionId}/artworks/${artworkId}` }),
    onSuccess: () => invalidateExhibitionQueries(queryClient, exhibitionId),
    meta: { successKey: 'toastExhibitionArtworkRemoveSuccess', errorKey: 'toastExhibitionArtworkRemoveError' },
  });
}

// POST .../views — public, no auth (same as browsing). Fires once per
// ArtworkDetailCard open (see App.tsx) as an automatic side effect of
// viewing, not a user-initiated action — no toast, success or failure.
export function useRecordArtworkView() {
  return useMutation({
    mutationFn: ({ exhibitionId, artworkId, sessionId }: { exhibitionId: string | null; artworkId: string; sessionId: string }) =>
      // bidderCount: distinct people who made an offer on the work (optional — older API builds omit it).
      post<{ count: number; bidderCount?: number }>({
        // null: opened on its own page rather than inside an exhibition.
        path: exhibitionId
          ? `${Paths.Exhibitions}/${exhibitionId}/artworks/${artworkId}/views`
          : `${Paths.Artworks}/${artworkId}/views`,
        payload: { sessionId },
      }),
    meta: { silentToast: true },
  });
}

export interface ApiExhibitionStats {
  totalVisitors: number;
  /** Offers on the exhibition's artworks (buyer-replaced ones left out), counted by the backend. */
  totalOffers: number;
  artworks: { artworkId: string; title: string; viewCount: number; offerCount: number }[];
}

// GET /exhibitions/mine/:id/stats — curator's per-exhibition analytics
// (CuratorPanel's "İstatistikler"), all-time cumulative counts, distinct
// from the live/concurrent counter useExhibitionVisitorCount tracks.
export function useExhibitionStats(exhibitionId: string) {
  return useApiGet<ApiExhibitionStats>(
    `${Paths.ExhibitionsMine}/${exhibitionId}/stats`,
    [Paths.ExhibitionsMine, exhibitionId, 'stats'],
    { enabled: Boolean(exhibitionId) },
  );
}
