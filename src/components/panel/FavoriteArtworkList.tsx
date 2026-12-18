import { currentIntlLocale } from '../../lib/i18n';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMyFavorites, useSetFavorite, type ApiFavorite } from '../../lib/api/domains/favorites';
import { HeartIcon } from '../layout/icons';
import ConfirmModal from '../common/ConfirmModal';
import { artworkInExhibitionPath, artworkPagePath } from '../../lib/share';
import { isArtworkSold } from '../../lib/artworkSold';

function formatAmount(amount: number, currency: string): string {
  return new Intl.NumberFormat(currentIntlLocale(), { style: 'currency', currency }).format(amount / 100);
}

// The "favorites" dashboard section — shared by every role except SUPERADMIN
// (ArtistPanel, CuratorPanel, BuyerPanel each mount it as a tab), since the
// content is purely the logged-in user's own list, not role-specific.
// Archived/unpublished artworks stay in the list as a dimmed "no longer
// available" card (the user removes them themselves) rather than silently
// vanishing.
export default function FavoriteArtworkList() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: favorites, isLoading } = useMyFavorites();
  const setFavorite = useSetFavorite();
  // Removing needs an explicit confirmation (no accidental un-favoriting).
  const [confirmRemoveFor, setConfirmRemoveFor] = useState<ApiFavorite | null>(null);

  if (isLoading) return null;
  if (!favorites || favorites.length === 0) {
    return <p className="text-brand-100">{t('favoritesEmpty')}</p>;
  }

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
        {favorites.map((favorite) => (
          <FavoriteCard
            key={favorite.id}
            favorite={favorite}
            onRemove={() => setConfirmRemoveFor(favorite)}
            onView={() =>
              navigate(
                favorite.exhibitionId
                  ? artworkInExhibitionPath(favorite.exhibitionId, favorite.artwork.id)
                  : artworkPagePath(favorite.artwork.id),
              )
            }
          />
        ))}
      </ul>

      {confirmRemoveFor && (
        <ConfirmModal
          message={t('favoriteRemoveConfirm', { title: confirmRemoveFor.artwork.title })}
          confirmLabel={t('favoriteRemove')}
          tone="danger"
          isSubmitting={setFavorite.isPending}
          onCancel={() => setConfirmRemoveFor(null)}
          onConfirm={() =>
            setFavorite.mutate(
              { artworkId: confirmRemoveFor.artwork.id, favorite: false },
              { onSettled: () => setConfirmRemoveFor(null) },
            )
          }
        />
      )}
    </>
  );
}

function FavoriteCard({
  favorite,
  onRemove,
  onView,
}: {
  favorite: ApiFavorite;
  onRemove: () => void;
  onView: () => void;
}) {
  const { t } = useTranslation();
  const { artwork, available, exhibitionId } = favorite;
  const isSold = isArtworkSold(artwork);

  return (
    <li className="flex flex-col overflow-hidden rounded-lg bg-white shadow ring-1 ring-brand-200">
      <div className="relative aspect-[4/3] bg-brand-100">
        <img
          src={artwork.imageUrl}
          alt={artwork.title}
          loading="lazy"
          className={`h-full w-full object-cover ${available && !isSold ? '' : 'opacity-40 grayscale'}`}
        />
        {!available && (
          <span className="absolute left-2 top-2 rounded-full bg-brand-900/80 px-2.5 py-1 text-xs font-medium text-white">
            {t('favoriteUnavailable')}
          </span>
        )}
        {available && isSold && (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-brand-900/80 px-2.5 py-1 text-xs font-medium text-white">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-red-500" />
            {t('statusSold')}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-0.5 p-2.5">
        <p className="truncate text-sm font-semibold text-brand-900" title={artwork.title}>{artwork.title}</p>
        <p className="truncate text-xs text-brand-600">{artwork.artistDisplayName}</p>
        {available && (
          <p className="text-sm text-brand-800">{formatAmount(artwork.priceAmount, artwork.currency)}</p>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          {available ? (
            <button
              type="button"
              onClick={onView}
              className="cursor-pointer rounded-md bg-brand-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-brand-800"
            >
              {t(exhibitionId ? 'favoriteViewInExhibition' : 'favoriteViewArtwork')}
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onRemove}
            aria-label={t('favoriteRemove')}
            title={t('favoriteRemove')}
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-red-300 text-red-600 transition-colors hover:bg-red-50"
          >
            <HeartIcon filled className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </li>
  );
}
