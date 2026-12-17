import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import Login from '../components/auth/Login';
import LanguageSwitcher from '../components/common/LanguageSwitcher';
import { AlertCircleIcon, InfoIcon } from '../components/layout/icons';
import { formatAmount } from '../components/panel/offerDisplay';
import { useOffer } from '../lib/api/domains/offers';
import { useAuth } from '../lib/auth/AuthContext';
import { readCheckoutReturn } from '../lib/checkoutReturn';
import { POLL_INTERVAL_MS, POLL_TIMEOUT_MS, paymentResultPhase } from '../lib/paymentResult';
import { myOrdersPath } from '../lib/orderRoutes';

/**
 * Where the buyer lands after iyzico's payment page (vea-api's callback
 * redirects here with ?offerId=…). Reads the purchase's real state; while
 * the backend is still settling it, polls for up to POLL_TIMEOUT_MS.
 */
export default function PaymentResult() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const offerId = params.get('offerId');
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();

  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setTimedOut(true), POLL_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const offerQuery = useOffer(isAuthenticated ? offerId : null, {
    refetchInterval: (query) =>
      query.state.data?.status === 'ACCEPTED' && !timedOut ? POLL_INTERVAL_MS : false,
  });
  const offer = offerQuery.data;
  const phase = paymentResultPhase({
    offerId,
    authLoading,
    isAuthenticated,
    offerLoading: offerQuery.isLoading,
    offerError: offerQuery.isError,
    status: offer?.status,
    timedOut,
  });

  const backPath = readCheckoutReturn(offerId) ?? '/home';
  const linkPrimary =
    'cursor-pointer rounded-lg bg-brand-900 px-6 py-3 text-center text-base font-medium text-brand-50 shadow-sm transition-colors hover:bg-brand-800';
  const linkSecondary =
    'cursor-pointer rounded-lg border border-brand-300 bg-white px-6 py-3 text-center text-base font-medium text-brand-800 transition-colors hover:bg-brand-50';

  let icon: ReactNode = null;
  let titleKey = '';
  let bodyKey = '';
  let bodyParams: Record<string, unknown> | undefined;
  if (phase === 'success') {
    titleKey = 'paymentResultSuccessTitle';
    // The seller's promise as it was when this order was bought (Offer.shippingDays).
    if (offer?.shippingDays != null) {
      bodyKey = 'paymentResultSuccessBodyDays';
      bodyParams = { count: offer.shippingDays };
    } else {
      bodyKey = 'paymentResultSuccessBody';
    }
  } else if (phase === 'pending' || phase === 'loading') {
    titleKey = 'paymentResultPendingTitle';
    bodyKey = 'paymentResultPendingBody';
  } else if (phase === 'slow') {
    icon = <InfoIcon className="h-7 w-7 text-brand-600" />;
    titleKey = 'paymentResultSlowTitle';
    bodyKey = 'paymentResultSlowBody';
  } else if (phase === 'failed') {
    icon = <AlertCircleIcon className="h-7 w-7 text-red-600" />;
    titleKey = 'paymentResultFailedTitle';
    bodyKey = 'paymentResultFailedBody';
  } else if (phase === 'unknown') {
    icon = <AlertCircleIcon className="h-7 w-7 text-brand-600" />;
    titleKey = 'paymentResultUnknownTitle';
    bodyKey = 'paymentResultUnknownBody';
  } else {
    titleKey = 'paymentResultLoginTitle';
    bodyKey = 'paymentResultLoginBody';
  }

  return (
    // Height pinned + overflow-y-auto: #root is overflow:hidden (see CLAUDE.md's ExhibitionSelect note).
    <div className="fixed inset-0 overflow-y-auto bg-brand-50">
      <div className="flex min-h-full flex-col items-center justify-center px-4 py-10">
        <div className="absolute right-4 top-4">
          <LanguageSwitcher />
        </div>
        <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl ring-1 ring-brand-950/10 sm:p-8" aria-live="polite">
          {phase !== 'success' && (
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-brand-100">
              {icon ?? (
                <span
                  aria-hidden="true"
                  className="h-6 w-6 animate-spin rounded-full border-2 border-brand-300 border-t-brand-800"
                />
              )}
            </div>
          )}
          <h1 className="font-display text-3xl text-brand-950">{t(titleKey)}</h1>
          <p className="mt-2 text-base text-brand-700">{t(bodyKey, bodyParams)}</p>

          {offer?.artwork && (phase === 'success' || phase === 'failed' || phase === 'slow' || phase === 'pending') && (
            <div className="mt-6 flex items-center gap-4">
              {offer.artwork.imageUrl ? (
                <img src={offer.artwork.imageUrl} alt="" className="h-16 w-16 shrink-0 rounded object-cover" />
              ) : (
                <div className="h-16 w-16 shrink-0 rounded bg-brand-100" />
              )}
              <div className="min-w-0">
                <p className="truncate font-medium text-brand-950">{offer.artwork.title}</p>
                <p className="text-sm tabular-nums text-brand-700">{formatAmount(offer.amount + (offer.buyerFeeAmount ?? 0), offer.currency)}</p>
              </div>
            </div>
          )}

          {phase === 'login' && (
            <div className="mt-6">
              <Login autoFocusEmail={false} />
            </div>
          )}

          <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:justify-end">
            {(phase === 'success' || phase === 'slow') && (
              <Link to={myOrdersPath(user?.role)} className={linkSecondary}>
                {t('paymentResultMyPurchases')}
              </Link>
            )}
            <Link to={backPath} className={linkPrimary}>
              {t(phase === 'failed' ? 'paymentResultTryAgain' : 'paymentResultBack')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
