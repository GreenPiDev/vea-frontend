import { currentIntlLocale } from '../lib/i18n';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { Artwork } from './3d/artworks';
import { useAuth } from '../lib/auth/AuthContext';
import { useCreateOffer, useMyOfferForArtwork } from '../lib/api/domains/offers';
import { formatDate } from './panel/orgDetailFormat';
import { useRecordArtworkView } from '../lib/api/domains/exhibitions';
import { getViewSessionId } from '../lib/viewSession';
import Login from './auth/Login';
import { CopyIcon, HeartIcon, ShareIcon } from './layout/icons';
import { copyToClipboard } from '../lib/copyToClipboard';
import { artworkShareUrl } from '../lib/share';
import { useShareLink } from '../lib/useShareLink';
import Tooltip from './layout/Tooltip';
import { useIsArtworkSold } from '../lib/liveSoldArtworks';
import { useMyFavoriteIds, useSetFavorite } from '../lib/api/domains/favorites';
import ZoomableImage from './common/ZoomableImage';
import GroupedAmountInput from './common/GroupedAmountInput';
import { currencySymbol } from '../lib/currencies';
import toast from 'react-hot-toast';
import { isOfferAmountTooLarge, toMinorUnits } from '../lib/offerAmount';

const STATUS_KEYS: Record<NonNullable<Artwork['status']>, string> = {
  DRAFT: 'statusDraft',
  LISTED: 'statusListed',
  IN_EXHIBITION: 'statusInExhibition',
  SOLD: 'statusSold',
  ARCHIVED: 'statusArchived',
};

const CATEGORY_KEYS: Record<NonNullable<Artwork['category']>, string> = {
  PAINTING: 'categoryPainting',
  SCULPTURE: 'categorySculpture',
  PHOTOGRAPHY: 'categoryPhotography',
  OTHER: 'categoryOther',
};

/** Hover loupe sizes (px) — module-level so ZoomableImage's effect isn't re-run every render. */
const CARD_MAGNIFIER = { width: 220, height: 150, zoom: 2.2 };
const LIGHTBOX_MAGNIFIER = { width: 320, height: 220, zoom: 1.8 };

interface ArtworkDetailCardProps {
  artwork: Artwork;
  exhibitionId: string;
  onClose: () => void;
  /** Phones/tablets: take the whole screen (image left, details right) instead of a floating card. */
  fullscreen?: boolean;
}

/**
 * Opened from the "i" icon rendered over the 3D scene (see App.tsx /
 * ArtworkIconProjector.tsx) — shows the painting's details and, for a real
 * (backend-sourced, purchasable) artwork, a "make an offer" form. App.tsx
 * handles releasing/re-acquiring pointer lock around this card's lifetime;
 * this component only deals with its own content and close affordances.
 */
export default function ArtworkDetailCard({ artwork, exhibitionId, onClose, fullscreen = false }: ArtworkDetailCardProps) {
  const { t, i18n } = useTranslation();
  const { user, isAuthenticated } = useAuth();
  const createOffer = useCreateOffer();
  const recordView = useRecordArtworkView();
  const [showOfferForm, setShowOfferForm] = useState(false);
  const [amount, setAmount] = useState('');
  const [showMinAmountWarning, setShowMinAmountWarning] = useState(false);
  // i18n key of the success message once an offer went out (a replacement reads differently).
  const [offerSentKey, setOfferSentKey] = useState<string | null>(null);
  const [viewCount, setViewCount] = useState<number | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  // Anonymous visitor tapped the heart: show the inline login prompt, and once
  // they've signed in (still on this card, no reload) add the artwork for them.
  const [favoriteLoginOpen, setFavoriteLoginOpen] = useState(false);

  const isPurchasable = artwork.artworkId != null;
  const share = useShareLink();

  function handleShareClick() {
    if (!artwork.artworkId) return;
    void share({
      url: artworkShareUrl(exhibitionId, artwork.artworkId),
      title: artwork.title,
      text: t('shareArtworkText', { title: artwork.title, artist: artwork.artist }),
    });
  }

  // One view recorded per card open — no dedup, a re-open counts again
  // (matches the literal ask: "opened" == "viewed"). Static demo paintings
  // (no artworkId) have nothing to attach a VisitEvent to, so they're skipped.
  const recordViewMutate = recordView.mutate;
  useEffect(() => {
    if (!artwork.artworkId) return;
    recordViewMutate(
      { exhibitionId, artworkId: artwork.artworkId, sessionId: getViewSessionId() },
      { onSuccess: (data) => setViewCount(data.count) },
    );
  }, [artwork.artworkId, exhibitionId, recordViewMutate]);
  // hasApprovedOffer is the informal "artist already accepted a buyer"
  // signal (see Offer.artistDecision) — treated the same as the real SOLD
  // status here even though Artwork.status may not have flipped yet, since
  // the backend also refuses new offers once it's true (see OffersService.create).
  // Also flips live while the card is open if the work is sold meanwhile (liveSoldArtworks.ts).
  const isSold = useIsArtworkSold(artwork);
  const isOwnArtwork = isAuthenticated && user?.id === artwork.sellerId;
  // Every role except SUPERADMIN can buy (mirrors the backend's @Roles on
  // POST /artworks/:id/offers) — sellers and curators are buyers too.
  const canBuy = isAuthenticated && user?.role !== 'SUPERADMIN';
  // The buyer's own live offer on this work (only they can see it — it comes
  // from /offers/mine/buying). A new offer replaces it (backend cancels the old one).
  const myOffer = useMyOfferForArtwork(artwork.artworkId, canBuy && !isOwnArtwork && !isSold);
  const hasOpenOffer = myOffer?.status === 'PENDING' && !myOffer.artistDecision;

  // Favoriting needs a real (backend) artwork; the owner can't favorite their
  // own work and SUPERADMIN has no favorites feature (mirrors the backend's
  // FavoritesService.add checks). Anonymous visitors still see the heart.
  const canFavorite = isPurchasable && !isOwnArtwork && user?.role !== 'SUPERADMIN';
  const { data: favoriteIds } = useMyFavoriteIds(isAuthenticated);
  const setFavorite = useSetFavorite();
  const isFavorite = artwork.artworkId != null && (favoriteIds?.includes(artwork.artworkId) ?? false);

  function handleFavoriteClick() {
    if (!artwork.artworkId) return;
    if (!isAuthenticated) {
      setFavoriteLoginOpen(true);
      return;
    }
    setFavorite.mutate({ artworkId: artwork.artworkId, favorite: !isFavorite });
  }

  const setFavoriteMutate = setFavorite.mutate;
  useEffect(() => {
    if (!favoriteLoginOpen || !isAuthenticated) return;
    setFavoriteLoginOpen(false);
    if (canFavorite && artwork.artworkId) {
      setFavoriteMutate({ artworkId: artwork.artworkId, favorite: true });
    }
  }, [favoriteLoginOpen, isAuthenticated, canFavorite, artwork.artworkId, setFavoriteMutate]);

  const priceLabel =
    artwork.priceAmount != null && artwork.currency
      ? new Intl.NumberFormat(currentIntlLocale(), { style: 'currency', currency: artwork.currency }).format(
          artwork.priceAmount / 100,
        )
      : null;

  // Artist-set floor (Artwork.maxDiscountPercent) — same
  // Math.ceil(priceAmount * (1 - pct/100)) formula OffersService.create
  // enforces server-side; this is only a UX convenience so the buyer sees
  // the constraint and the button disables before hitting a 400.
  const minAmountMajor =
    artwork.priceAmount != null && artwork.maxDiscountPercent != null
      ? Math.ceil(artwork.priceAmount * (1 - artwork.maxDiscountPercent / 100)) / 100
      : null;
  const enteredAmount = Number(amount);
  const belowMinimum = minAmountMajor != null && amount !== '' && enteredAmount < minAmountMajor;
  const minAmountLabel =
    minAmountMajor != null && artwork.currency
      ? new Intl.NumberFormat(currentIntlLocale(), { style: 'currency', currency: artwork.currency }).format(minAmountMajor)
      : null;

  function handleSubmitOffer(e: FormEvent) {
    e.preventDefault();
    if (!artwork.artworkId) return;
    if (belowMinimum) {
      setShowMinAmountWarning(true);
      return;
    }
    if (isOfferAmountTooLarge(Number(amount))) {
      toast.error(t('artworkOfferTooLarge'));
      return;
    }
    createOffer.mutate(
      { artworkId: artwork.artworkId, amount: toMinorUnits(Number(amount)) },
      {
        onSuccess: () => {
          setOfferSentKey(hasOpenOffer ? 'artworkOfferUpdated' : 'artworkOfferSuccess');
          setShowOfferForm(false);
          setAmount('');
        },
      },
    );
  }

  return (
    <>
    <div
      className={
        fullscreen
          ? '@container fixed inset-0 z-50 flex bg-brand-50'
          : '@container fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4'
      }
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={
          fullscreen
            ? // Portrait (narrow) screens: picture on top, details scrolling under it; side by side once wide.
              'relative flex h-full w-full flex-col overflow-hidden bg-brand-50 @xl:flex-row'
            : 'relative flex max-h-full w-full max-w-6xl flex-col rounded-2xl bg-brand-50 shadow-2xl @3xl:max-h-[88%] @3xl:flex-row'
        }
      >
        {/* Heart + close share one top-right row and one look (round outlined
            buttons) so they never overlap; each has a hover tooltip. */}
        <div className="absolute right-3 top-3 z-10 flex items-center gap-2">
          {isPurchasable && (
            <Tooltip label={t('shareArtwork')}>
              <button
                type="button"
                onClick={handleShareClick}
                aria-label={t('shareArtwork')}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-brand-300 bg-brand-50 text-brand-600 transition-colors hover:bg-brand-100 hover:text-brand-900"
              >
                <ShareIcon className="h-5 w-5" />
              </button>
            </Tooltip>
          )}
          {canFavorite && (
            <Tooltip label={t(isFavorite ? 'favoriteRemove' : 'favoriteAdd')}>
              <button
                type="button"
                onClick={handleFavoriteClick}
                disabled={isSold}
                aria-pressed={isFavorite}
                aria-label={t(isFavorite ? 'favoriteRemove' : 'favoriteAdd')}
                className={`flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
                  isSold
                    ? 'cursor-not-allowed border-brand-200 bg-brand-50 text-brand-300 opacity-60'
                    : isFavorite
                      ? 'cursor-pointer border-red-300 bg-red-50 text-red-600 hover:bg-red-100'
                      : 'cursor-pointer border-brand-300 bg-brand-50 text-brand-600 hover:bg-brand-100 hover:text-red-600'
                }`}
              >
                <HeartIcon filled={isFavorite} className="h-5 w-5" />
              </button>
            </Tooltip>
          )}
          <Tooltip label={t('artworkDetailClose')} align="end">
            <button
              type="button"
              onClick={onClose}
              aria-label={t('artworkDetailClose')}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-brand-300 bg-brand-50 text-lg text-brand-600 transition-colors hover:bg-brand-100 hover:text-brand-900"
            >
              ✕
            </button>
          </Tooltip>
        </div>

        <div
          aria-label={t('artworkDetailZoomLabel')}
          className={`flex shrink-0 flex-col items-center gap-2 overflow-hidden bg-brand-950 pb-3 ${
            fullscreen
              ? 'h-[45%] w-full @xl:h-full @xl:w-[45%]'
              : 'h-80 rounded-t-2xl @3xl:h-auto @3xl:w-[40%] @3xl:rounded-l-2xl @3xl:rounded-tr-none'
          }`}
        >
          {/* Pinch/wheel zooms in place; a tap opens the fullscreen viewer. */}
          <ZoomableImage
            src={artwork.image}
            alt={artwork.title}
            onTap={() => setLightboxOpen(true)}
            magnifier={CARD_MAGNIFIER}
            className="min-h-0 w-full flex-1 p-4"
          />
          <span className="px-3 text-center text-xs font-medium text-brand-200">
            {t(fullscreen ? 'artworkDetailZoomHintTouch' : 'artworkDetailZoomHint')}
          </span>
        </div>

        <div className={`flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto ${
          fullscreen ? 'p-5 @xl:pr-14' : 'rounded-b-2xl p-6 @3xl:rounded-bl-none @3xl:rounded-r-2xl'
        }`}>
          <div className={fullscreen ? '@xl:pr-24' : 'pr-32'}>
            <div>
              <h2 className="text-2xl font-semibold leading-tight text-brand-900">{artwork.title}</h2>
              <p className="mt-1 text-base text-brand-600">
                {artwork.artist}
                {artwork.year ? ` · ${artwork.year}` : ''}
              </p>
            </div>
          </div>

          {isPurchasable && isSold && (
            <p className="flex items-center gap-2 text-base font-medium text-red-700">
              <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full bg-red-600" />
              {t('artworkDetailSoldNotice')}
            </p>
          )}

          {canFavorite && favoriteLoginOpen && !isAuthenticated && (
            <div className="rounded-md border border-brand-200 bg-white p-3">
              <p className="mb-2 text-base text-brand-700">{t('favoriteLoginPrompt')}</p>
              <Login autoFocusEmail={false} />
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {artwork.category && (
              <span className="rounded-full bg-brand-100 px-3 py-1 text-sm font-medium text-brand-800">
                {t(CATEGORY_KEYS[artwork.category])}
              </span>
            )}
            {artwork.framed != null && (
              <span className="rounded-full bg-brand-100 px-3 py-1 text-sm font-medium text-brand-800">
                {t(artwork.framed ? 'artworkDetailFramed' : 'artworkDetailUnframed')}
              </span>
            )}
            {isSold ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-sm font-medium text-brand-800">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-red-600" />
                {t('artworkSoldLabel')}
              </span>
            ) : (
              artwork.status && (
                <span className="rounded-full bg-brand-100 px-3 py-1 text-sm font-medium text-brand-800">
                  {t(STATUS_KEYS[artwork.status])}
                </span>
              )
            )}
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-base">
            {artwork.technique && (
              <div className="col-span-2">
                <dt className="text-sm text-brand-500">{t('artworkDetailTechniqueLabel')}</dt>
                <dd className="text-brand-800">{artwork.technique}</dd>
              </div>
            )}
            {artwork.heightCm != null && artwork.widthCm != null && (
              <div>
                <dt className="text-sm text-brand-500">{t('artworkDetailDimensionsLabel')}</dt>
                <dd className="text-brand-800">
                  {t('artworkDetailDimensions', { height: artwork.heightCm, width: artwork.widthCm })}
                </dd>
              </div>
            )}
            {priceLabel && (
              <div>
                <dt className="text-sm text-brand-500">{t('artworkFormPrice')}</dt>
                <dd className="inline-flex items-center gap-1.5 font-medium text-brand-900">
                  {priceLabel}
                  <Tooltip label={t('copyPrice')} placement="top">
                    <button
                      type="button"
                      onClick={() => {
                        void copyToClipboard(priceLabel).then((ok) =>
                          ok ? toast.success(t('priceCopied')) : toast.error(t('copyFailed')),
                        );
                      }}
                      aria-label={t('copyPrice')}
                      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-brand-500 transition-colors hover:bg-brand-100 hover:text-brand-800"
                    >
                      <CopyIcon className="h-3.5 w-3.5" />
                    </button>
                  </Tooltip>
                </dd>
              </div>
            )}
          </dl>

          {artwork.story && (
            <div className="border-l-2 border-brand-300 pl-3">
              <p className="text-sm font-medium uppercase tracking-wide text-brand-500">
                {t('artworkDetailManifestoLabel')}
              </p>
              <p className="mt-1 whitespace-pre-line text-base italic text-brand-700">{artwork.story}</p>
            </div>
          )}

          {artwork.note && (
            <div>
              <p className="text-sm font-medium uppercase tracking-wide text-brand-500">
                {t('artworkDetailSpecialNotesLabel')}
              </p>
              <p className="mt-1 whitespace-pre-line text-base text-brand-700">{artwork.note}</p>
            </div>
          )}

          {viewCount !== null && (
            <p className="text-sm text-brand-500">{t('artworkViewCount', { count: viewCount })}</p>
          )}

          {!isPurchasable && (
            <p className="text-base text-brand-600">{t('artworkDetailDemoNotice')}</p>
          )}

          {isPurchasable && !isSold && isOwnArtwork && (
            <p className="text-base text-brand-600">{t('artworkDetailOwnArtworkNotice')}</p>
          )}

          {isPurchasable && !isSold && !isOwnArtwork && !isAuthenticated && !favoriteLoginOpen && (
            <div>
              <p className="mb-2 text-base text-brand-600">{t('artworkDetailLoginPrompt')}</p>
              <Login autoFocusEmail={false} />
            </div>
          )}

          {isPurchasable && !isSold && !isOwnArtwork && canBuy && (
            <div className="border-t border-brand-200 pt-4">
              {offerSentKey && <p className="mb-3 text-base font-medium text-brand-800">{t(offerSentKey)}</p>}
              {myOffer && (
                <div className="mb-3 rounded-md border border-brand-200 bg-brand-100 px-3 py-2 text-base text-brand-800">
                  <p className="font-medium">{t('artworkMyOfferTitle')}</p>
                  <p>
                    {new Intl.NumberFormat(currentIntlLocale(), { style: 'currency', currency: myOffer.currency }).format(
                      myOffer.amount / 100,
                    )}{' '}
                    · {formatDate(myOffer.createdAt, i18n.language)}
                  </p>
                  <p className="text-brand-600">
                    {myOffer.artistDecision === 'REJECTED' ? t('artworkMyOfferRejected') : t('artworkMyOfferPending')}
                  </p>
                </div>
              )}
              {!showOfferForm ? (
                <button
                  type="button"
                  onClick={() => setShowOfferForm(true)}
                  className="rounded-md bg-brand-700 px-3 py-2 text-base font-medium text-white hover:bg-brand-800"
                >
                  {t(hasOpenOffer ? 'artworkMyOfferUpdate' : 'artworkOfferSubmit')}
                </button>
              ) : (
                <form onSubmit={handleSubmitOffer} className="flex flex-col gap-2">
                  {hasOpenOffer && <p className="text-base text-brand-600">{t('artworkOfferReplaceNotice')}</p>}
                  <label className="text-base text-brand-700" htmlFor="artwork-offer-amount">
                    {t('artworkOfferAmountLabel')}
                  </label>
                  <div className="flex items-center rounded-md border border-brand-300 bg-white focus-within:border-brand-500">
                    {artwork.currency && (
                      <span aria-hidden="true" className="select-none pl-3 text-base text-brand-600">
                        {currencySymbol(artwork.currency, currentIntlLocale())}
                      </span>
                    )}
                    <GroupedAmountInput
                      id="artwork-offer-amount"
                      required
                      autoFocus
                      value={amount}
                      onValueChange={(raw) => {
                        setAmount(raw);
                        setShowMinAmountWarning(false);
                      }}
                      className="min-w-0 flex-1 rounded-md bg-transparent px-3 py-2 text-base text-brand-900 outline-none"
                    />
                  </div>
                  {showMinAmountWarning && belowMinimum && minAmountLabel && (
                    <p className="text-base font-medium text-red-600">
                      {t('artworkOfferMinAmount', { amount: minAmountLabel })}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={createOffer.isPending}
                    className="rounded-md bg-brand-700 px-3 py-2 text-base font-medium text-white hover:bg-brand-800 disabled:opacity-50"
                  >
                    {createOffer.isPending ? t('artworkOfferSending') : t('artworkOfferSubmit')}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>

    {lightboxOpen && (
      <div
        className={`fixed inset-0 z-[60] flex items-center justify-center bg-black/90 ${fullscreen ? '' : 'p-4'}`}
        onClick={() => setLightboxOpen(false)}
      >
        <button
          onClick={() => setLightboxOpen(false)}
          aria-label={t('artworkDetailClose')}
          className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition hover:bg-black/60"
        >
          ✕
        </button>
        {/* Pinch / wheel / double-tap to zoom, drag to pan. */}
        <ZoomableImage src={artwork.image} alt={artwork.title} magnifier={LIGHTBOX_MAGNIFIER} className="h-full w-full" />
      </div>
    )}
    </>
  );
}
