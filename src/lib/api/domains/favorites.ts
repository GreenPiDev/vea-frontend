// Per-user artwork favorites. Two reads with different jobs: the id list
// (cheap, drives every heart's filled/outline state from one cached request)
// and the full list (the dashboard's favorites page). One toggle mutation
// updates the id list optimistically so the heart flips instantly.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Paths } from '../paths';
import { post, remove } from '../client';
import { useApiGetList } from '../factory';
import type { ApiArtwork } from './artworks';

export interface ApiFavorite {
  id: string;
  createdAt: string;
  /** False once the artwork was archived/unpublished — the page keeps the card (flagged "no longer available") so the user can remove it themselves; re-publishing makes it available again. */
  available: boolean;
  /** An active exhibition the artwork is currently shown in, if any — target of the "see in exhibition" link. */
  exhibitionId: string | null;
  artwork: ApiArtwork;
}

// Keyed under [Paths.FavoritesMine] so invalidating that one prefix
// refreshes both the page list and the id list.
const IDS_KEY = [Paths.FavoritesMine, 'ids'];

export function useMyFavorites() {
  return useApiGetList<ApiFavorite>(Paths.FavoritesMine);
}

/** `enabled` should be `isAuthenticated` — the endpoint needs a session. */
export function useMyFavoriteIds(enabled: boolean) {
  return useApiGetList<string>(Paths.FavoritesMineIds, IDS_KEY, { enabled });
}

export function useSetFavorite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ artworkId, favorite }: { artworkId: string; favorite: boolean }) =>
      favorite
        ? post<{ favorited: boolean }>({ path: `/artworks/${artworkId}/favorite` })
        : remove<{ favorited: boolean }>({ path: `/artworks/${artworkId}/favorite` }),
    onMutate: async ({ artworkId, favorite }) => {
      await queryClient.cancelQueries({ queryKey: IDS_KEY });
      const previous = queryClient.getQueryData<string[]>(IDS_KEY);
      queryClient.setQueryData<string[]>(IDS_KEY, (ids = []) =>
        favorite ? (ids.includes(artworkId) ? ids : [...ids, artworkId]) : ids.filter((id) => id !== artworkId),
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(IDS_KEY, context.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: [Paths.FavoritesMine] });
    },
    meta: {
      successKey: (vars: unknown) =>
        (vars as { favorite: boolean }).favorite ? 'toastFavoriteAddSuccess' : 'toastFavoriteRemoveSuccess',
      errorKey: (vars: unknown) =>
        (vars as { favorite: boolean }).favorite ? 'toastFavoriteAddError' : 'toastFavoriteRemoveError',
    },
  });
}
