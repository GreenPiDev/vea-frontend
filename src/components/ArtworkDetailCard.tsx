import { currentIntlLocale } from '../lib/i18n';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { ArtworkInfo } from '../lib/artworkInfo';
import { useAuth } from '../lib/auth/AuthContext';
import { useCreateOffer, useMyOfferForArtwork } from '../lib/api/domains/offers';
import { formatDate } from './panel/orgDetailFormat';
import { useRecordArtworkView } from '../lib/api/domains/exhibitions';
import { getViewSessionId } from '../lib/viewSession';
import Login from './auth/Login';
import { CheckIcon, CloseIcon, CopyIcon, EyeIcon, GalleryIcon, HeartIcon, InfoIcon, PeopleIcon, ShareIcon } from './layout/icons';
import { copyToClipboard } from '../lib/copyToClipboard';
import { artworkInExhibitionPath, artworkPagePath, artworkShareUrl } from '../lib/share';
import { useShareLink } from '../lib/useShareLink';
import Tooltip from './layout/Tooltip';
import { useIsArtworkSold } from '../lib/liveSoldArtworks';
import { useMyFavoriteIds, useSetFavorite } from '../lib/api/domains/favorites';
import ZoomableImage from './common/ZoomableImage';
import GroupedAmountInput from './common/GroupedAmountInput';
import { currencySymbol } from '../lib/currencies';
import toast from 'react-hot-toast';
import { isOfferAmountTooLarge, toMinorUnits } from '../lib/offerAmount';
import { useBuyNowAvailability } from '../lib/api/domains/checkout';
import BuyNowModal from './checkout/BuyNowModal';
import ArtworkQuestions from './questions/ArtworkQuestions';

const STATUS_KEYS: Record<NonNullable<ArtworkInfo['status']>, string> = {
  DRAFT: 'statusDraft',
  LISTED: 'statusListed',
  IN_EXHIBITION: 'statusInExhibition',
  SOLD: 'statusSold',
  ARCHIVED: 'statusArchived',
};

const CATEGORY_KEYS: Record<NonNullable<ArtworkInfo['category']>, string> = {
  PAINTING: 'categoryPainting',
  SCULPTURE: 'categorySculpture',
  PHOTOGRAPHY: 'categoryPhotography',
  OTHER: 'categoryOther',
};

/** Hover loupe sizes (px) — module-level so ZoomableImage's effect isn't re-run every render. */
const CARD_MAGNIFIER = { width: 220, height: 150, zoom: 2.2 };
const LIGHTBOX_MAGNIFIER = { width: 320, height: 220, zoom: 1.8 };

interface ArtworkDetailCardProps {
  artwork: ArtworkInfo;
  /**
   * The exhibition the card is open in. Null: `variant="page"` — the artwork's
   * own page (pages/ArtworkPage.tsx), in the page's flow instead of over it.
   */
  exhibitionId: string | null;
  /** Page only: the live exhibition the work hangs in, for "see it in the exhibition". */
  onShowIn?: { id: string; title: string } | null;
  onClose?: () => void;
  /** Phones/tablets: take the whole screen (image left, details right) instead of a floating card. */
  fullscreen?: boolean;
}

/**
 * Also the body of the artwork's own page, so buying, offers, favorites and
 * questions work the same on both sides of the site.
 *
 * Opened from the "i" icon rendered over the 3D scene (see App.tsx /
 * ArtworkIconProjector.tsx) — shows the painting's details and, for a real
 * (backend-sourced, purchasable) artwork, a "make an offer" form and, where
 * the gallery takes payments, "Hemen Al" (BuyNowModal → iyzico). App.tsx
 * handles releasing/re-acquiring pointer lock around this card's lifetime;
 * this component only deals with its own content and close affordances.
 */
export default function ArtworkDetailCard({
  artwork,
  exhibitionId,
  onShowIn,
  onClose,
  fullscreen = false,
}: ArtworkDetailCardProps) {
  const { t, i18n } = useTranslation();
  const isPage = exhibitionId === null;
  const { user, isAuthenticated } = useAuth();
  const createOffer = useCreateOffer();
  const recordView = useRecordArtworkView();
  const [showOfferForm, setShowOfferForm] = useState(false);
  const [amount, setAmount] = useState('');
  const [showMinAmountWarning, setShowMinAmountWarning] = useState(false);
  // i18n key of the success message once an offer went out (a replacement reads differently).
  const [offerSentKey, setOfferSentKey] = useState<string | null>(null);
  const [viewCount, setViewCount] = useState<number | null>(null);
  // Distinct people who made an offer on this work (social proof — the count only, never who/how much).
  const [bidderCount, setBidderCount] = useState<number | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  // Anonymous visitor tapped the heart: show the inline login prompt, and once
  // they've signed in (still on this card, no reload) add the artwork for them.
  const [favoriteLoginOpen, setFavoriteLoginOpen] = useState(false);

  // The question form is open. Signed out it starts with a sign-in, and only one sign-in shows at a time.
  const [asking, setAsking] = useState(false);

  const isPurchasable = artwork.artworkId != null;
  const share = useShareLink();

  function handleShareClick() {
    if (!artwork.artworkId) return;
    void share({
      url: isPage
        ? `${window.location.origin}${artworkPagePath(artwork.artworkId)}`
        : artworkShareUrl(exhibitionId, artwork.artworkId),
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
      {
        onSuccess: (data) => {
          setViewCount(data.count);
          setBidderCount(data.bidderCount ?? null);
        },
      },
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
      setAsking(false);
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
          // A visitor's first offer on this work makes them a new bidder; a
          // replacement (they already had one) doesn't change the head count.
          if (!myOffer) setBidderCount((n) => (n === null ? n : n + 1));
          setOfferSentKey(hasOpenOffer ? 'artworkOfferUpdated' : 'artworkOfferSuccess');
          setShowOfferForm(false);
          setAmount('');
        },
      },
    );
  }

  // Shared looks — premium but quiet: hairline borders, small tracked
  // uppercase labels, one dark primary action.
  const eyebrow = 'text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-500';
  const roundButton =
    'flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-brand-200/80 bg-brand-50/90 text-brand-700 shadow-sm backdrop-blur transition-colors hover:bg-white hover:text-brand-950';
  const primaryButton =
    'cursor-pointer rounded-lg bg-brand-900 px-6 py-3 text-base font-medium text-brand-50 shadow-sm transition-colors hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50';
  const secondaryButton =
    'cursor-pointer rounded-lg border border-brand-300 bg-white px-6 py-3 text-base font-medium text-brand-800 transition-colors hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-50';
  const tag =
    'inline-flex items-center gap-1.5 rounded-md border border-brand-200 bg-white/60 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-brand-600';

  const canOffer = isPurchasable && !isSold && !isOwnArtwork && canBuy;
  // "Hemen Al" (direct purchase at the list price) — only where the backend
  // says it's possible: payments configured, the work has a price, and
  // nobody else is mid-payment on it (RESERVED).
  const buyNowAvailability = useBuyNowAvailability(artwork.artworkId, canOffer);
  const canBuyNow = canOffer && buyNowAvailability.data?.available === true;
  const buyNowReserved = canOffer && buyNowAvailability.data?.reason === 'RESERVED';
  const [buyNowOpen, setBuyNowOpen] = useState(false);
  // Seller's promise for a work still for sale: handed to the carrier within
  // this many business days of the payment.
  const showShipping = isPurchasable && !isSold && artwork.shippingDays != null;
  const hasSpecs =
    Boolean(artwork.technique) || (artwork.heightCm != null && artwork.widthCm != null) || showShipping;
  // The offer action lives in a footer that never scrolls away. The price
  // deliberately does NOT sit next to it (it's with the artwork's details):
  // side by side they read as "this button sends an offer at that price".
  const showFooter = canOffer || (isPurchasable && isSold);

  function closeOfferForm() {
    setShowOfferForm(false);
    setAmount('');
    setShowMinAmountWarning(false);
  }

  const Heading = isPage ? 'h1' : 'h2';

  return (
    <>
    <div
      className={
        isPage
          ? '@container w-full'
          : fullscreen
          ? '@container fixed inset-0 z-50 flex bg-brand-50'
          : '@container fixed inset-0 z-50 flex items-center justify-center bg-brand-950/70 p-4 backdrop-blur-sm motion-safe:animate-detail-backdrop-in @3xl:p-8'
      }
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={
          isPage
            ? 'relative flex w-full flex-col @3xl:flex-row @3xl:items-start @3xl:gap-4'
            : fullscreen
            ? // Portrait (narrow) screens: picture on top, details under it; side by side once wide.
              'relative flex h-full w-full flex-col overflow-hidden bg-brand-50 @xl:flex-row'
            : 'relative flex max-h-full w-full max-w-7xl flex-col overflow-hidden rounded-2xl bg-brand-50 shadow-2xl ring-1 ring-brand-950/10 motion-safe:animate-detail-card-in @3xl:h-[min(90%,56rem)] @3xl:flex-row'
        }
      >
        {/* Share / favorite / close: one frosted row in the card's top-right
            corner — readable over the dark picture (portrait) and the light
            details column (side by side) alike. */}
        <div className="absolute right-3 top-3 z-10 flex items-center gap-2 @3xl:right-4 @3xl:top-4">
          {isPurchasable && (
            <Tooltip label={t('shareArtwork')}>
              <button type="button" onClick={handleShareClick} aria-label={t('shareArtwork')} className={roundButton}>
                <ShareIcon className="h-[18px] w-[18px]" />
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
                className={
                  isSold
                    ? 'flex h-10 w-10 cursor-not-allowed items-center justify-center rounded-full border border-brand-200 bg-brand-50/90 text-brand-300 opacity-60 backdrop-blur'
                    : isFavorite
                      ? 'flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-red-200 bg-red-50/95 text-red-600 shadow-sm backdrop-blur transition-colors hover:bg-red-100'
                      : `${roundButton} hover:text-red-600`
                }
              >
                <HeartIcon filled={isFavorite} className="h-[18px] w-[18px]" />
              </button>
            </Tooltip>
          )}
          {onClose && (
            <Tooltip label={t('artworkDetailClose')} align="end">
              <button type="button" onClick={onClose} aria-label={t('artworkDetailClose')} className={roundButton}>
                <CloseIcon className="h-[18px] w-[18px]" />
              </button>
            </Tooltip>
          )}
        </div>

        {/* On the page a plain picture: the zoomable one takes over touch and wheel, which would stop the
            page from scrolling under it. A tap still opens the zoomable fullscreen viewer. */}
        {isPage && (
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label={t('artworkDetailZoomLabel')}
            className="flex h-[55vh] w-full shrink-0 cursor-zoom-in items-center justify-center rounded-xl bg-[radial-gradient(ellipse_at_center,var(--color-brand-900)_0%,var(--color-brand-950)_75%)] p-6 @3xl:sticky @3xl:top-20 @3xl:h-[min(calc(100dvh-7rem),54rem)] @3xl:w-[56%] @3xl:p-10"
          >
            <img src={artwork.image} alt={artwork.title} className="max-h-full max-w-full object-contain" />
          </button>
        )}

        {/* The picture on a dark, softly lit "wall". */}
        {!isPage && (
        <div
          aria-label={t('artworkDetailZoomLabel')}
          className={`flex shrink-0 flex-col items-center overflow-hidden bg-[radial-gradient(ellipse_at_center,var(--color-brand-900)_0%,var(--color-brand-950)_75%)] ${
            fullscreen ? 'h-[45%] w-full @xl:h-full @xl:w-1/2' : 'h-72 @3xl:h-full @3xl:w-[56%]'
          }`}
        >
          {/* Pinch/wheel zooms in place; a tap opens the fullscreen viewer. */}
          <ZoomableImage
            src={artwork.image}
            alt={artwork.title}
            onTap={() => setLightboxOpen(true)}
            magnifier={CARD_MAGNIFIER}
            className={`min-h-0 w-full flex-1 ${fullscreen ? 'p-4 @xl:p-8' : 'p-6 @3xl:p-12'}`}
          />
          <span className="px-4 pb-3 text-center text-[11px] tracking-wide text-brand-300/80">
            {t(fullscreen ? 'artworkDetailZoomHintTouch' : 'artworkDetailZoomHint')}
          </span>
        </div>
        )}

        <div className="flex min-h-0 flex-1 flex-col">
          <div
            className={`flex min-h-0 flex-1 flex-col gap-6 ${isPage ? '' : 'overflow-y-auto'} ${
              fullscreen ? 'px-5 pb-5 pt-3 @xl:px-8' : 'px-6 pb-6 pt-3 @3xl:px-10 @3xl:pb-8 @3xl:pt-4'
            }`}
          >
            <div>
              {/* Tag row shares the buttons' height and keeps clear of them. */}
              <div className={`flex min-h-10 flex-wrap items-center gap-1.5 ${fullscreen ? '@xl:pr-36' : 'pr-36'}`}>
                {artwork.category && <span className={tag}>{t(CATEGORY_KEYS[artwork.category])}</span>}
                {artwork.framed != null && (
                  <span className={tag}>{t(artwork.framed ? 'artworkDetailFramed' : 'artworkDetailUnframed')}</span>
                )}
                {isSold ? (
                  <span className={`${tag} border-red-200 bg-red-50 text-red-700`}>
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-red-600" />
                    {t('artworkSoldLabel')}
                  </span>
                ) : (
                  artwork.status && <span className={tag}>{t(STATUS_KEYS[artwork.status])}</span>
                )}
              </div>

              <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-brand-500">{artwork.artist}</p>
              <Heading
                className={`mt-2 font-display leading-[1.15] text-brand-950 ${
                  fullscreen ? 'text-2xl @xl:text-3xl' : 'text-3xl @3xl:text-[2.5rem]'
                }`}
              >
                {artwork.title}
              </Heading>
              {artwork.year && <p className="mt-2 text-base text-brand-600">{artwork.year}</p>}

              {/* Interest signals: views quiet, bidders a soft highlighted tag
                  (social proof, visible without scrolling). No bidder tag at
                  0 — "nobody offered" would discourage. */}
              {(viewCount !== null || (bidderCount ?? 0) > 0) && (
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                  {viewCount !== null && (
                    <span className="inline-flex items-center gap-1.5 text-brand-500">
                      <EyeIcon className="h-4 w-4" />
                      {t('artworkViewCount', { count: viewCount })}
                    </span>
                  )}
                  {(bidderCount ?? 0) > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-brand-200 bg-brand-100 px-2.5 py-0.5 font-medium text-brand-800">
                      <PeopleIcon className="h-4 w-4 text-brand-600" />
                      {t('artworkBidderCount', { count: bidderCount })}
                    </span>
                  )}
                </div>
              )}

              {/* The way across to the site's other side. */}
              {onShowIn && artwork.artworkId && (
                <Link
                  to={artworkInExhibitionPath(onShowIn.id, artwork.artworkId)}
                  className="mt-5 flex items-center gap-3 rounded-xl border border-brand-300 bg-white px-4 py-3 text-brand-900 transition-colors hover:border-brand-500 hover:bg-brand-100/60"
                >
                  <GalleryIcon className="h-5 w-5 shrink-0 text-brand-600" />
                  <span className="min-w-0">
                    <span className="block text-base font-medium">{t('artworkSeeInExhibition')}</span>
                    <span className="block truncate text-sm text-brand-600">{onShowIn.title}</span>
                  </span>
                </Link>
              )}
              {!isPage && artwork.artworkId && (
                <a
                  href={artworkPagePath(artwork.artworkId)}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-block text-sm font-medium text-brand-700 underline underline-offset-4 hover:text-brand-950"
                >
                  {t('artworkOpenPage')}
                </a>
              )}
            </div>

            {canFavorite && favoriteLoginOpen && !isAuthenticated && (
              <div className="rounded-xl border border-brand-200 bg-white p-4 @3xl:p-5">
                <p className="mb-3 text-base text-brand-700">{t('favoriteLoginPrompt')}</p>
                <Login autoFocusEmail={false} />
              </div>
            )}

            {hasSpecs && (
              <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-y border-brand-200/70 py-5">
                {artwork.technique && (
                  <div className="col-span-2">
                    <dt className={eyebrow}>{t('artworkDetailTechniqueLabel')}</dt>
                    <dd className="mt-1 text-base text-brand-900">{artwork.technique}</dd>
                  </div>
                )}
                {artwork.heightCm != null && artwork.widthCm != null && (
                  <div>
                    <dt className={eyebrow}>{t('artworkDetailDimensionsLabel')}</dt>
                    <dd className="mt-1 text-base tabular-nums text-brand-900">
                      {t('artworkDetailDimensions', { height: artwork.heightCm, width: artwork.widthCm })}
                    </dd>
                  </div>
                )}
                {showShipping && (
                  <div>
                    <dt className={eyebrow}>{t('artworkDetailShippingLabel')}</dt>
                    <dd className="mt-1 text-base text-brand-900">
                      {t('artworkDetailShippingDays', { count: artwork.shippingDays })}
                    </dd>
                  </div>
                )}
              </dl>
            )}

            {artwork.story && (
              <div>
                <p className={eyebrow}>{t('artworkDetailManifestoLabel')}</p>
                <p className="mt-2 whitespace-pre-line border-l-2 border-brand-300 pl-4 font-display text-lg italic leading-relaxed text-brand-800">
                  {artwork.story}
                </p>
              </div>
            )}

            {artwork.note && (
              <div>
                <p className={eyebrow}>{t('artworkDetailSpecialNotesLabel')}</p>
                <p className="mt-2 whitespace-pre-line text-base leading-relaxed text-brand-700">{artwork.note}</p>
              </div>
            )}

            {priceLabel && (
              <div className="border-t border-brand-200/70 pt-5">
                <p className={eyebrow}>{t('artworkFormPrice')}</p>
                <div className="mt-1 flex items-center gap-1.5">
                  <span className="text-2xl font-semibold tabular-nums tracking-tight text-brand-950 @3xl:text-[1.75rem]">
                    {priceLabel}
                  </span>
                  <Tooltip label={t('copyPrice')} placement="top">
                    <button
                      type="button"
                      onClick={() => {
                        void copyToClipboard(priceLabel).then((ok) =>
                          ok ? toast.success(t('priceCopied')) : toast.error(t('copyFailed')),
                        );
                      }}
                      aria-label={t('copyPrice')}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-brand-500 transition-colors hover:bg-brand-100 hover:text-brand-900"
                    >
                      <CopyIcon className="h-4 w-4" />
                    </button>
                  </Tooltip>
                </div>
              </div>
            )}

            {(!isPurchasable || (isPurchasable && !isSold && isOwnArtwork)) && (
              <p className="flex items-start gap-2.5 rounded-lg border border-brand-200 bg-white/60 px-4 py-3 text-sm text-brand-700">
                <InfoIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
                {t(!isPurchasable ? 'artworkDetailDemoNotice' : 'artworkDetailOwnArtworkNotice')}
              </p>
            )}

            {isPurchasable && !isSold && !isOwnArtwork && !isAuthenticated && !favoriteLoginOpen && !asking && (
              <div className="rounded-xl border border-brand-200 bg-white p-4 @3xl:p-5">
                <p className="mb-3 text-base text-brand-700">{t('artworkDetailLoginPrompt')}</p>
                <Login autoFocusEmail={false} />
              </div>
            )}

            {artwork.artworkId && (
              <ArtworkQuestions
                key={artwork.artworkId}
                artworkId={artwork.artworkId}
                canAsk={!isSold && !isOwnArtwork && user?.role !== 'SUPERADMIN'}
                asking={asking}
                onAskingChange={(open) => {
                  if (open) setFavoriteLoginOpen(false);
                  setAsking(open);
                }}
              />
            )}

            {canOffer && myOffer && (
              <div className="rounded-xl border border-brand-200 bg-white px-4 py-3">
                <p className={eyebrow}>{t('artworkMyOfferTitle')}</p>
                <p className="mt-1 text-base text-brand-900">
                  <span className="text-lg font-semibold tabular-nums">
                    {new Intl.NumberFormat(currentIntlLocale(), { style: 'currency', currency: myOffer.currency }).format(
                      myOffer.amount / 100,
                    )}
                  </span>
                  <span className="text-brand-500"> · {formatDate(myOffer.createdAt, i18n.language)}</span>
                </p>
                <p className="mt-1 flex items-center gap-2 text-sm text-brand-600">
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${myOffer.artistDecision === 'REJECTED' ? 'bg-red-500' : 'bg-brand-400'}`}
                  />
                  {myOffer.artistDecision === 'REJECTED' ? t('artworkMyOfferRejected') : t('artworkMyOfferPending')}
                </p>
              </div>
            )}
          </div>

          {showFooter && (
            <div
              className={`shrink-0 border-t border-brand-200/80 ${
                isPage ? 'sticky bottom-0 bg-brand-100' : 'bg-brand-100/50'
              } ${
                fullscreen
                  ? 'px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 @xl:px-8'
                  : 'px-6 py-4 @3xl:px-10 @3xl:py-5'
              }`}
            >
              {offerSentKey && (
                <p className="mb-3 flex items-center gap-2 text-sm font-medium text-brand-800">
                  <CheckIcon className="h-4 w-4 shrink-0 text-brand-600" />
                  {t(offerSentKey)}
                </p>
              )}
              {buyNowReserved && !showOfferForm && (
                <p className="mb-3 flex items-start gap-2 text-sm text-brand-700">
                  <InfoIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
                  {t('buyNowReservedNotice')}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                {isPurchasable && isSold && (
                  <p className="inline-flex items-center gap-2 text-sm font-medium text-red-700">
                    <span aria-hidden="true" className="h-2 w-2 rounded-full bg-red-600" />
                    {t('artworkDetailSoldNotice')}
                  </p>
                )}
                {canOffer && !showOfferForm && (
                  <>
                    {/* Says up front that these only open a form — nothing is sent or charged yet. */}
                    <p className="min-w-0 flex-1 basis-56 text-sm text-brand-600">
                      {t(canBuyNow ? 'artworkBuyOrOfferHint' : 'artworkOfferStartHint')}
                    </p>
                    <div className="flex grow gap-2 @sm:grow-0">
                      <button
                        type="button"
                        onClick={() => setShowOfferForm(true)}
                        className={`${canBuyNow ? secondaryButton : primaryButton} flex-1 @sm:flex-none`}
                      >
                        {t(hasOpenOffer ? 'artworkMyOfferUpdate' : 'artworkOfferOpen')}
                      </button>
                      {canBuyNow && (
                        <button
                          type="button"
                          onClick={() => setBuyNowOpen(true)}
                          className={`${primaryButton} flex-1 @sm:flex-none`}
                        >
                          {t('buyNowOpen')}
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>

              {canOffer && showOfferForm && (
                <form onSubmit={handleSubmitOffer} className="mt-4 flex flex-col gap-2">
                  {hasOpenOffer && <p className="text-sm text-brand-600">{t('artworkOfferReplaceNotice')}</p>}
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <label className={eyebrow} htmlFor="artwork-offer-amount">
                      {t('artworkOfferAmountLabel')}
                    </label>
                    {/* The asking price as a reference right where the amount is typed. */}
                    {priceLabel && (
                      <span className="text-sm text-brand-500">
                        {t('artworkFormPrice')}: <span className="font-medium tabular-nums text-brand-800">{priceLabel}</span>
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col gap-2 @sm:flex-row">
                    <div className="flex min-w-0 flex-1 items-center rounded-lg border border-brand-300 bg-white transition-shadow focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-200">
                      {artwork.currency && (
                        <span aria-hidden="true" className="select-none pl-4 text-lg text-brand-500">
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
                        className="min-w-0 flex-1 rounded-lg bg-transparent px-3 py-2.5 text-lg tabular-nums text-brand-950 outline-none"
                      />
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={closeOfferForm}
                        className="flex-1 cursor-pointer rounded-lg border border-brand-300 bg-white px-4 py-3 text-base font-medium text-brand-700 transition-colors hover:bg-brand-50 @sm:flex-none"
                      >
                        {t('commonCancel')}
                      </button>
                      <button type="submit" disabled={createOffer.isPending} className={`${primaryButton} flex-1 @sm:flex-none`}>
                        {createOffer.isPending ? t('artworkOfferSending') : t('artworkOfferSubmit')}
                      </button>
                    </div>
                  </div>
                  {showMinAmountWarning && belowMinimum && minAmountLabel && (
                    <p className="text-sm font-medium text-red-600">
                      {t('artworkOfferMinAmount', { amount: minAmountLabel })}
                    </p>
                  )}
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>

    {buyNowOpen && canOffer && (
      <BuyNowModal
        artwork={artwork}
        returnPath={isPage ? artworkPagePath(artwork.artworkId!) : `/exhibition/${exhibitionId}`}
        onClose={() => setBuyNowOpen(false)}
        onConflict={() => void buyNowAvailability.refetch()}
        methods={buyNowAvailability.data?.methods ?? { card: true, bankTransfer: false }}
        quote={buyNowAvailability.data?.quote}
        fullscreen={fullscreen}
      />
    )}

    {lightboxOpen && (
      <div
        className={`fixed inset-0 z-[60] flex items-center justify-center bg-black/90 ${fullscreen ? '' : 'p-4'}`}
        onClick={() => setLightboxOpen(false)}
      >
        <button
          onClick={() => setLightboxOpen(false)}
          aria-label={t('artworkDetailClose')}
          className="absolute right-4 top-4 z-10 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition hover:bg-black/60"
        >
          <CloseIcon className="h-[18px] w-[18px]" />
        </button>
        {/* Pinch / wheel / double-tap to zoom, drag to pan. */}
        <ZoomableImage src={artwork.image} alt={artwork.title} magnifier={LIGHTBOX_MAGNIFIER} className="h-full w-full" />
      </div>
    )}
    </>
  );
}
