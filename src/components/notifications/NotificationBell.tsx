import { currentIntlLocale } from '../../lib/i18n';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadNotificationCount,
  type ApiNotification,
} from '../../lib/api/domains/notifications';
import { useMySales, useOrganizationSales } from '../../lib/api/domains/orders';
import { useAuth } from '../../lib/auth/AuthContext';
import { orderStage } from '../../lib/orderDisplay';
import { orderDetailPath, salesPath } from '../../lib/orderRoutes';
import { questionsPath } from '../../lib/questionRoutes';
import { BellIcon } from '../layout/icons';
import ShipReminder from './ShipReminder';

// Renders a notification's message from its (type, payload) — the backend
// never stores a pre-rendered string (see Notification model's comment),
// so every event type this app knows about gets mapped here. Adding a new
// notification-producing feature elsewhere only needs a new case here, not
// a schema/gateway change (see vea-api's NotificationsService).
function renderMessage(n: ApiNotification, t: (key: string, opts?: Record<string, unknown>) => string): string {
  const payload = n.payload;
  switch (n.type) {
    case 'OFFER_CREATED': {
      const amount = new Intl.NumberFormat(currentIntlLocale(), {
        style: 'currency',
        currency: String(payload.currency ?? 'TRY'),
      }).format(Number(payload.amount ?? 0) / 100);
      return t('notifOfferCreated', { artworkTitle: payload.artworkTitle, amount });
    }
    case 'OFFER_UPDATED': {
      const format = (minor: unknown) =>
        new Intl.NumberFormat(currentIntlLocale(), {
          style: 'currency',
          currency: String(payload.currency ?? 'TRY'),
        }).format(Number(minor ?? 0) / 100);
      return t('notifOfferUpdated', {
        artworkTitle: payload.artworkTitle,
        amount: format(payload.amount),
        previousAmount: format(payload.previousAmount),
      });
    }
    case 'OFFER_CANCELLED': {
      const amount = new Intl.NumberFormat(currentIntlLocale(), {
        style: 'currency',
        currency: String(payload.currency ?? 'TRY'),
      }).format(Number(payload.amount ?? 0) / 100);
      return t('notifOfferCancelled', { artworkTitle: payload.artworkTitle, amount });
    }
    case 'OFFER_DECISION': {
      const key = payload.decision === 'APPROVED' ? 'notifOfferDecisionApproved' : 'notifOfferDecisionRejected';
      return t(key, { artworkTitle: payload.artworkTitle });
    }
    case 'ARTWORK_REMOVAL_REQUESTED':
      return t('notifRemovalRequested', {
        artworkTitle: payload.artworkTitle,
        exhibitionTitle: payload.exhibitionTitle,
      });
    case 'ARTWORK_REMOVAL_DECIDED': {
      const key =
        payload.decision === 'APPROVED' ? 'notifRemovalDecisionApproved' : 'notifRemovalDecisionRejected';
      return t(key, { artworkTitle: payload.artworkTitle });
    }
    case 'ARTWORK_FAVORITED':
      return t('notifArtworkFavorited', { artworkTitle: payload.artworkTitle });
    case 'PURCHASE_COMPLETED':
    case 'ARTWORK_PURCHASED': {
      const amount = new Intl.NumberFormat(currentIntlLocale(), {
        style: 'currency',
        currency: String(payload.currency ?? 'TRY'),
      }).format(Number(payload.amount ?? 0) / 100);
      const key = n.type === 'PURCHASE_COMPLETED' ? 'notifPurchaseCompleted' : 'notifArtworkPurchased';
      return t(key, { artworkTitle: payload.artworkTitle, amount });
    }
    case 'ORDER_SHIPPED':
      return t('notifOrderShipped', {
        artworkTitle: payload.artworkTitle,
        carrier: payload.carrier,
        trackingNumber: payload.trackingNumber,
      });
    case 'ORDER_DELIVERED':
      return t(payload.auto ? 'notifOrderDeliveredAuto' : 'notifOrderDelivered', {
        artworkTitle: payload.artworkTitle,
      });
    case 'TRANSFER_AWAITED': {
      const amount = new Intl.NumberFormat(currentIntlLocale(), {
        style: 'currency',
        currency: String(payload.currency ?? 'TRY'),
      }).format(Number(payload.amount ?? 0) / 100);
      return t('notifTransferAwaited', { artworkTitle: payload.artworkTitle, amount, reference: payload.reference });
    }
    case 'TRANSFER_CANCELLED': {
      const key =
        payload.reason === 'expired'
          ? 'notifTransferExpired'
          : payload.reason === 'buyer'
            ? 'notifTransferCancelledByBuyer'
            : 'notifTransferCancelledByGallery';
      return t(key, { artworkTitle: payload.artworkTitle });
    }
    case 'ARTIST_PAID': {
      const amount = new Intl.NumberFormat(currentIntlLocale(), {
        style: 'currency',
        currency: String(payload.currency ?? 'TRY'),
      }).format(Number(payload.amount ?? 0) / 100);
      return t('notifArtistPaid', { artworkTitle: payload.artworkTitle, amount });
    }
    case 'QUESTION_ASKED':
      return t('notifQuestionAsked', { artworkTitle: payload.artworkTitle });
    case 'QUESTION_ANSWERED':
      return t('notifQuestionAnswered', { artworkTitle: payload.artworkTitle });
    case 'ORDER_REFUNDED': {
      const amount = new Intl.NumberFormat(currentIntlLocale(), {
        style: 'currency',
        currency: String(payload.currency ?? 'TRY'),
      }).format(Number(payload.amount ?? 0) / 100);
      return t('notifOrderRefunded', { artworkTitle: payload.artworkTitle, amount });
    }
    default:
      return n.type;
  }
}

interface NotificationBellProps {
  /** Mirrors Header's transparent-at-top vs. scrolled "milky coffee" state —
   * the icon is brand-700 by default, which disappears against the
   * transparent header's dark backdrop, so it needs to lighten to white
   * at the top the same way the rest of the header row does. */
  atTop?: boolean;
}

// Sales looked up for the ship-by reminder: the newest page is enough, the
// notifications shown are recent too (100 = the server's page size limit).
const RECENT_SALES = { page: 1, pageSize: 100 };

export default function NotificationBell({ atTop }: NotificationBellProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { data: notifications } = useNotifications();
  const { data: unreadCount } = useUnreadNotificationCount();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const count = unreadCount?.count ?? 0;

  // A "sold" notification leads the seller to the sale (that's where it's
  // shipped from). The ship-by reminder comes from the live order, not the
  // notification, so it disappears once the order is on its way.
  const navigate = useNavigate();
  const { user } = useAuth();
  const role = user?.role;
  const artistSales = useMySales(RECENT_SALES, open && role === 'SELLER');
  const orgSales = useOrganizationSales(RECENT_SALES, open && role === 'GALLERY_ADMIN');
  const sales = role === 'SELLER' ? artistSales.data?.items : orgSales.data?.items;

  const soldOrderId = (n: ApiNotification) =>
    n.type === 'ARTWORK_PURCHASED' && salesPath(role) && typeof n.payload.offerId === 'string'
      ? n.payload.offerId
      : null;

  const shipBy = (n: ApiNotification) => {
    const order = sales?.find((o) => o.id === soldOrderId(n));
    return order && orderStage(order) === 'toShip' ? order.shipBy : null;
  };

  const handleClick = (n: ApiNotification) => {
    if (!n.readAt) markRead.mutate(n.id);
    if (n.type === 'QUESTION_ASKED' || n.type === 'QUESTION_ANSWERED') {
      setOpen(false);
      navigate(questionsPath(role, n.type === 'QUESTION_ASKED' ? 'answerer' : 'asker'));
      return;
    }
    const orderId = soldOrderId(n);
    if (!orderId) return;
    setOpen(false);
    navigate(orderDetailPath(role, 'seller', orderId));
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t('notificationsTitle')}
        className={`relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-md transition-colors duration-300 ${
          atTop ? 'text-white hover:bg-white/15' : 'text-brand-700 hover:bg-brand-100'
        }`}
      >
        <BellIcon />
        {count > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-medium text-white">
            {count > 9 ? '9+' : count}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          {/* On a phone the bell isn't at the screen's right edge (the menu button sits beside it), so a
              right-anchored w-80 panel ran off the left edge; there it spans the width under the h-16 bar. */}
          <div className="absolute right-0 z-50 mt-2 w-80 max-w-[90vw] rounded-lg bg-white shadow-lg ring-1 ring-brand-200 max-sm:fixed max-sm:inset-x-3 max-sm:top-16 max-sm:w-auto max-sm:max-w-none">
            <div className="flex items-center justify-between border-b border-brand-100 px-4 py-2">
              <span className="text-sm font-semibold text-brand-900">{t('notificationsTitle')}</span>
              {count > 0 && (
                <button
                  onClick={() => markAllRead.mutate()}
                  className="text-xs text-brand-600 underline hover:text-brand-900"
                >
                  {t('notificationsMarkAllRead')}
                </button>
              )}
            </div>

            <div className="max-h-96 overflow-y-auto">
              {(!notifications || notifications.length === 0) && (
                <p className="px-4 py-6 text-center text-sm text-brand-600">{t('notificationsEmpty')}</p>
              )}
              <ul>
                {notifications?.map((n) => {
                  const deadline = shipBy(n);
                  return (
                    <li key={n.id}>
                      <button
                        onClick={() => handleClick(n)}
                        className={`block w-full px-4 py-3 text-left text-sm ${
                          n.readAt ? 'text-brand-600' : 'bg-brand-50 font-medium text-brand-900'
                        } hover:bg-brand-100`}
                      >
                        {renderMessage(n, t)}
                        {deadline && <ShipReminder shipBy={deadline} />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
