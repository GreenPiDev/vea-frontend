import { copyToClipboard } from './copyToClipboard';
import { isTouchPrimaryDevice } from './navigationMode';

/**
 * Shareable links for an exhibition and for one artwork inside it.
 *
 * An exhibition link is the existing `/exhibition/:id` route. An artwork link adds `?artwork=<backend artwork id>`:
 * App.tsx reads it on entry, puts the visitor in front of that work and opens its detail card.
 * The backend `Artwork.id` is used (not the ExhibitionArtwork link id) so the link survives the work being
 * re-placed in the room.
 */
export const SHARE_ARTWORK_PARAM = 'artwork';

export function exhibitionShareUrl(exhibitionId: string, origin: string = window.location.origin): string {
  return `${origin}/exhibition/${encodeURIComponent(exhibitionId)}`;
}

export function artworkShareUrl(
  exhibitionId: string,
  artworkId: string,
  origin: string = window.location.origin,
): string {
  return `${exhibitionShareUrl(exhibitionId, origin)}?${SHARE_ARTWORK_PARAM}=${encodeURIComponent(artworkId)}`;
}

/** An artwork's own page on the shop side ("Eserler"). */
export function artworkPagePath(artworkId: string): string {
  return `/artworks/${encodeURIComponent(artworkId)}`;
}

/** The exhibition with the visitor standing in front of the work. */
export function artworkInExhibitionPath(exhibitionId: string, artworkId: string): string {
  return artworkShareUrl(exhibitionId, artworkId, '');
}

/** The `?artwork=` value of a URL search string, or null. */
export function sharedArtworkIdFromSearch(search: string): string | null {
  const id = new URLSearchParams(search).get(SHARE_ARTWORK_PARAM);
  return id ? id : null;
}

export interface SharePayload {
  url: string;
  title: string;
  text?: string;
}

/** `shared`: the system share sheet finished; `copied`: the link is on the clipboard; `cancelled`: the visitor closed the sheet. */
export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed';

/**
 * Touch devices open the system share sheet (WhatsApp, Messages, …) when the browser has one; everywhere else —
 * and when the sheet itself fails — the link is copied. Desktop deliberately copies even where `navigator.share`
 * exists: Windows' share dialog is unfamiliar, and "link copied" is what desktop visitors expect.
 */
export async function shareLink(
  payload: SharePayload,
  { preferNativeShare = isTouchPrimaryDevice() }: { preferNativeShare?: boolean } = {},
): Promise<ShareResult> {
  if (preferNativeShare && typeof navigator.share === 'function') {
    const data: ShareData = { url: payload.url, title: payload.title, text: payload.text };
    if (typeof navigator.canShare !== 'function' || navigator.canShare(data)) {
      try {
        await navigator.share(data);
        return 'shared';
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
        // Not allowed here (e.g. no user activation left) — fall back to copying.
      }
    }
  }
  return (await copyToClipboard(payload.url)) ? 'copied' : 'failed';
}
