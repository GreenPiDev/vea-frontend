import { useSyncExternalStore } from "react";
import { isArtworkSold } from "./artworkSold";

/**
 * Artworks reported sold over the socket (`exhibition:artworkSold`) while a visitor is in a show — the scene
 * marks them in place (red dot on the wall label, "sold" in the label modal, offer form hidden in the detail
 * card). Deliberately NOT written into the TanStack Query exhibition cache: a new exhibition object would go
 * through adaptApiExhibition again and rebuild the whole room (layout, light bakes, textures) — a visible
 * hitch for everyone walking it. Only the consumers that show "sold" subscribe here, per artwork.
 *
 * Grow-only for the session: a sale isn't undone, and the next REST load carries the same state anyway.
 */
export interface LiveSoldStore {
  has: (artworkId: string | undefined) => boolean;
  /** Notifies only when the id is new. */
  mark: (artworkId: string) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createLiveSoldStore(): LiveSoldStore {
  const sold = new Set<string>();
  const listeners = new Set<() => void>();
  return {
    has: (artworkId) => (artworkId ? sold.has(artworkId) : false),
    mark: (artworkId) => {
      if (sold.has(artworkId)) return;
      sold.add(artworkId);
      listeners.forEach((l) => l());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

export const liveSoldArtworks = createLiveSoldStore();

/** True once the backend artwork `artworkId` was reported sold live (static/demo works have no id → false). */
export function useLiveArtworkSold(artworkId: string | undefined): boolean {
  return useSyncExternalStore(liveSoldArtworks.subscribe, () => liveSoldArtworks.has(artworkId));
}

/** isArtworkSold (data as loaded) OR reported sold live since. */
export function useIsArtworkSold(artwork: { artworkId?: string; status?: string; hasApprovedOffer?: boolean }): boolean {
  const live = useLiveArtworkSold(artwork.artworkId);
  return live || isArtworkSold(artwork);
}
