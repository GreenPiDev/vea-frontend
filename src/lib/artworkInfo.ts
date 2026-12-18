import type { Artwork } from '../components/3d/artworks';
import type { ApiArtwork } from './api/domains/artworks';
import i18n from './i18n';

/** What an artwork *is*, without where it hangs — all the detail card and the checkout need. */
export type ArtworkInfo = Pick<
  Artwork,
  | 'title'
  | 'artist'
  | 'year'
  | 'image'
  | 'artworkId'
  | 'technique'
  | 'framed'
  | 'category'
  | 'heightCm'
  | 'widthCm'
  | 'story'
  | 'note'
  | 'priceAmount'
  | 'currency'
  | 'maxDiscountPercent'
  | 'shippingDays'
  | 'status'
  | 'sellerId'
  | 'hasApprovedOffer'
>;

/** Shared by the 3D scene (backendAdapter.ts) and the artwork's own page. */
export function toArtworkInfo(artwork: ApiArtwork): ArtworkInfo {
  return {
    title: artwork.title,
    artist: artwork.artistDisplayName || artwork.artistProfile?.displayName || i18n.t('artworkUnknownArtist'),
    year: artwork.yearCreated ? String(artwork.yearCreated) : '',
    image: artwork.imageUrl,
    artworkId: artwork.id,
    technique: artwork.technique,
    framed: artwork.framed,
    category: artwork.category,
    heightCm: artwork.heightCm,
    widthCm: artwork.widthCm,
    story: artwork.story,
    note: artwork.note,
    priceAmount: artwork.priceAmount,
    currency: artwork.currency,
    maxDiscountPercent: artwork.maxDiscountPercent,
    shippingDays: artwork.shippingDays,
    status: artwork.status,
    sellerId: artwork.artistProfile?.userId,
    hasApprovedOffer: artwork.hasApprovedOffer,
  };
}
