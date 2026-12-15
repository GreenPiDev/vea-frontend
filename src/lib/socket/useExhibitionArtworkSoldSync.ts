import { useEffect } from 'react';
import { liveSoldArtworks } from '../liveSoldArtworks';
import { connectSocket } from './socketClient';
import { SOCKET_EVENTS } from './socketEvents';

interface ArtworkSoldPayload {
  exhibitionId: string;
  artworkId: string;
}

/**
 * Marks artworks of this exhibition sold the moment vea-api reports it (artist approves an offer, or the
 * sale is released) — into liveSoldArtworks, not the query cache, so the room isn't rebuilt mid-visit.
 * Listens only: the room itself is joined by useExhibitionVisitorCount (the event goes to the visitor room).
 */
export function useExhibitionArtworkSoldSync(exhibitionId: string | undefined): void {
  useEffect(() => {
    if (!exhibitionId) return;
    const socket = connectSocket();
    const handleSold = (payload: ArtworkSoldPayload) => {
      if (payload?.exhibitionId === exhibitionId && payload.artworkId) liveSoldArtworks.mark(payload.artworkId);
    };
    socket.on(SOCKET_EVENTS.ExhibitionArtworkSold, handleSold);
    return () => {
      socket.off(SOCKET_EVENTS.ExhibitionArtworkSold, handleSold);
    };
  }, [exhibitionId]);
}
