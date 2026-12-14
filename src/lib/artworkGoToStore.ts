/**
 * "Take me to this painting" requests from the DOM (thumbnail rail, action bar) to ArtworkGoTo inside the
 * Canvas. A plain event channel instead of App state on purpose (2026-12-14): as a prop, every request
 * re-rendered App and with it the whole Canvas tree, and the glide only started after that — a visible pause
 * between the click and the move.
 */
export interface ArtworkGoToRequest {
  artworkId: string;
  /** Glide there along the routed floor-marker walk instead of teleporting. */
  glide: boolean;
}

export interface ArtworkGoToStore {
  request: (request: ArtworkGoToRequest) => void;
  subscribe: (listener: (request: ArtworkGoToRequest) => void) => () => void;
}

export function createArtworkGoToStore(): ArtworkGoToStore {
  const listeners = new Set<(request: ArtworkGoToRequest) => void>();
  return {
    request: (request) => listeners.forEach((l) => l(request)),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
