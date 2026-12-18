import { useState, type ReactNode } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '../../../lib/api/client';
import {
  useConfirmDelivery,
  useOrder,
  useRefundOrder,
  type ApiOrderDetail,
} from '../../../lib/api/domains/orders';
import { useAuth } from '../../../lib/auth/AuthContext';
import { copyToClipboard } from '../../../lib/copyToClipboard';
import {
  canConfirmDelivery,
  canRefund,
  canShip,
  formatAddress,
  isAwaitingTransfer,
  orderStage,
  payoutStage,
} from '../../../lib/orderDisplay';
import { useCancelBankTransfer, useConfirmBankTransfer } from '../../../lib/api/domains/checkout';
import { formatIban } from '../../../lib/iban';
import { formatPhoneForDisplay } from '../../../lib/phone';
import BankTransferDetails from '../../checkout/BankTransferDetails';
import PayArtistModal from './PayArtistModal';
import { orderListPath } from '../../../lib/orderRoutes';
import ConfirmModal from '../../common/ConfirmModal';
import CopyButton from '../../common/CopyButton';
import BackLink from '../../layout/BackLink';
import { CheckIcon } from '../../layout/icons';
import PanelLayout from '../../layout/PanelLayout';
import { useArtistNavItems } from '../artistNavItems';
import { useBuyerNavItems } from '../buyerNavItems';
import { useCuratorNavItems } from '../curatorNavItems';
import { formatAmount } from '../offerDisplay';
import { formatDate, formatDateTime } from '../orgDetailFormat';
import OrderSummary from './OrderSummary';
import RevenueBreakdown from '../revenue/RevenueBreakdown';
import ShipmentInfo from './ShipmentInfo';
import ShipOrderModal from './ShipOrderModal';

interface OrderDetailPageProps {
  onBack: () => void;
  /** Opened from "Siparişlerim" (buyer) or from "Satışlarım"/"Satışlar" (seller). */
  side: 'buyer' | 'seller';
}

/**
 * One order: progress, shipping, delivery address, and the actions for this
 * side — ship / correct tracking (artist, gallery admin), cancel + refund
 * (gallery admin, before shipping), "Teslim aldım" (buyer). Lives in the
 * caller's own panel (same sidebar), under its list path.
 */
export default function OrderDetailPage({ onBack, side }: OrderDetailPageProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { orderId = '' } = useParams<{ orderId: string }>();
  const { data: order, error, isLoading } = useOrder(orderId);
  const confirmDelivery = useConfirmDelivery();
  const refundOrder = useRefundOrder();
  const [shipping, setShipping] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [refunding, setRefunding] = useState(false);
  const confirmTransfer = useConfirmBankTransfer();
  const cancelTransfer = useCancelBankTransfer();
  const [confirmingTransfer, setConfirmingTransfer] = useState(false);
  const [cancellingTransfer, setCancellingTransfer] = useState(false);
  const [payingArtist, setPayingArtist] = useState(false);

  const artistNav = useArtistNavItems();
  const curatorNav = useCuratorNavItems();
  const buyerNav = useBuyerNavItems();
  const panel =
    user?.role === 'GALLERY_ADMIN'
      ? { title: t('curatorPanelTitle'), nav: curatorNav, base: '/dashboard/organization' }
      : user?.role === 'SELLER'
        ? { title: t('artistPanelTitle'), nav: artistNav, base: '/dashboard/artist' }
        : { title: t('buyerPanelHeaderTitle'), nav: buyerNav, base: '/dashboard/buyer' };

  const listPath = orderListPath(user?.role, side);
  const notFound = error instanceof ApiError && error.status === 404;
  const isSeller = side === 'seller' && order?.buyer !== undefined;

  return (
    <PanelLayout
      title={panel.title}
      navItems={panel.nav}
      activeSectionId={side === 'seller' ? 'sales' : 'orders'}
      onSelectSection={(id) => navigate(`${panel.base}/${id}`)}
      onBack={onBack}
      fullWidth
    >
      <div className="flex flex-col gap-5">
        <BackLink to={listPath} />

        {notFound || (error && !isLoading) ? (
          <p className="text-sm text-brand-200">{t('orderNotFound')}</p>
        ) : isLoading || !order ? (
          <p className="text-sm text-brand-200">{t('listLoading')}</p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-3">
            <section className="flex flex-col gap-5 rounded-lg bg-white p-5 shadow ring-1 ring-brand-200 lg:col-span-2">
              <OrderSummary order={order} side={isSeller ? 'seller' : 'buyer'} />
              <OrderProgress order={order} locale={i18n.language} />
              <OrderNotes order={order} isSeller={isSeller} />

              {!isSeller && isAwaitingTransfer(order) && order.bankTransfer && order.paymentReference && (
                <BankTransferDetails
                  {...order.bankTransfer}
                  amount={order.amount}
                  currency={order.currency}
                  reference={order.paymentReference}
                  deadline={order.paymentDeadline}
                />
              )}

              <div className="flex flex-wrap justify-end gap-2 border-t border-brand-100 pt-4 empty:hidden">
                {isAwaitingTransfer(order) && (isSeller ? user?.role === 'GALLERY_ADMIN' : true) && (
                  <button
                    type="button"
                    onClick={() => setCancellingTransfer(true)}
                    className="rounded-md border border-red-300 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
                  >
                    {t(isSeller ? 'transferCancelReservation' : 'transferCancelOrder')}
                  </button>
                )}
                {isSeller && user?.role === 'GALLERY_ADMIN' && isAwaitingTransfer(order) && (
                  <button
                    type="button"
                    onClick={() => setConfirmingTransfer(true)}
                    className="rounded-md bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800"
                  >
                    {t('transferConfirm')}
                  </button>
                )}
                {isSeller && user?.role === 'GALLERY_ADMIN' && canRefund(order) && (
                  <button
                    type="button"
                    onClick={() => setRefunding(true)}
                    className="rounded-md border border-red-300 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
                  >
                    {t('salesRefund')}
                  </button>
                )}
                {isSeller && canShip(order) && (
                  <button
                    type="button"
                    onClick={() => setShipping(true)}
                    className={
                      orderStage(order) === 'toShip'
                        ? 'rounded-md bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800'
                        : 'rounded-md border border-brand-300 px-4 py-2 text-sm font-medium text-brand-700 hover:bg-brand-100'
                    }
                  >
                    {t(orderStage(order) === 'toShip' ? 'salesShip' : 'salesEditShipment')}
                  </button>
                )}
                {!isSeller && canConfirmDelivery(order) && (
                  <button
                    type="button"
                    onClick={() => setConfirming(true)}
                    className="rounded-md bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800"
                  >
                    {t('myOrderConfirmDelivery')}
                  </button>
                )}
              </div>
            </section>

            <div className="flex flex-col gap-4">
              <Card title={t('orderShipmentTitle')}>
                {order.shipment ? (
                  <ShipmentInfo order={order} />
                ) : (
                  <p className="text-sm text-brand-600">{t('orderNotShippedYet')}</p>
                )}
              </Card>

              {order.shippingAddress && (
                <Card
                  title={t('orderDeliveryAddress')}
                  action={
                    isSeller && orderStage(order) !== 'refunded' ? (
                      <button
                        type="button"
                        onClick={() => {
                          const text = `${formatAddress(order.shippingAddress!)}\n${formatPhoneForDisplay(order.shippingAddress!.phone)}`;
                          void copyToClipboard(text).then((ok) =>
                            ok ? toast.success(t('salesAddressCopied')) : toast.error(t('copyFailed')),
                          );
                        }}
                        className="text-xs font-medium text-brand-700 underline underline-offset-2 hover:text-brand-950"
                      >
                        {t('salesCopyAddress')}
                      </button>
                    ) : undefined
                  }
                >
                  <p className="whitespace-pre-line text-sm text-brand-800">{formatAddress(order.shippingAddress)}</p>
                  <p className="mt-2 text-sm text-brand-700">
                    {t('salesBuyerPhone')}{' '}
                    <a href={`tel:${order.shippingAddress.phone}`} className="font-medium text-brand-900">
                      {formatPhoneForDisplay(order.shippingAddress.phone)}
                    </a>
                  </p>
                  {isSeller && order.buyer && (
                    <p className="text-sm text-brand-700">
                      {t('salesBuyerEmail')}{' '}
                      <a href={`mailto:${order.buyer.email}`} className="break-all font-medium text-brand-900">
                        {order.buyer.email}
                      </a>
                    </p>
                  )}
                </Card>
              )}

              {order.invoiceInfo && (
                <Card title={t('invoiceSection')}>
                  <p className="whitespace-pre-line text-sm text-brand-800">
                    {formatAddress({ ...order.invoiceInfo, contactName: order.invoiceInfo.title, phone: '' })}
                  </p>
                  {order.invoiceInfo.type === 'CORPORATE' && (
                    <p className="mt-2 text-sm text-brand-700">
                      {t('invoiceTaxOffice')}: {order.invoiceInfo.taxOffice}
                      <br />
                      {t('invoiceTaxNumber')}: {order.invoiceInfo.taxNumber}
                    </p>
                  )}
                </Card>
              )}

              <Card title={t('orderPaymentTitle')}>
                <dl className="grid grid-cols-2 gap-y-1.5 text-sm">
                  <dt className="text-brand-600">{t('revenuePrice')}</dt>
                  <dd className="text-right font-medium tabular-nums text-brand-950">
                    {formatAmount(order.amount, order.currency)}
                  </dd>
                  {order.buyerFeeAmount > 0 && (
                    <>
                      <dt className="text-brand-600">{t('revenueBuyerFee')}</dt>
                      <dd className="text-right tabular-nums text-brand-800">
                        {formatAmount(order.buyerFeeAmount, order.currency)}
                      </dd>
                      <dt className="font-medium text-brand-900">{t('revenueTotalPaid')}</dt>
                      <dd className="text-right font-semibold tabular-nums text-brand-950">
                        {formatAmount(order.totalCharged, order.currency)}
                      </dd>
                    </>
                  )}
                  {isSeller && order.commissionAmount != null && (
                    <>
                      <dt className="text-brand-600">{t('orderCommission')}</dt>
                      <dd className="text-right tabular-nums text-brand-800">
                        {formatAmount(order.commissionAmount, order.currency)}
                      </dd>
                      <dt className="text-brand-600">{t('orderArtistShare')}</dt>
                      <dd className="text-right font-medium tabular-nums text-brand-950">
                        {formatAmount(order.amount - order.commissionAmount, order.currency)}
                      </dd>
                    </>
                  )}
                  <dt className="text-brand-600">{t('orderColDate')}</dt>
                  <dd className="text-right text-brand-800">{formatDateTime(order.createdAt, i18n.language)}</dd>
                  <dt className="text-brand-600">{t('orderPaymentMethod')}</dt>
                  <dd className="text-right text-brand-800">
                    {t(order.paymentMethod === 'BANK_TRANSFER' ? 'buyNowMethodTransfer' : 'buyNowMethodCard')}
                  </dd>
                  {order.paymentReference && (
                    <>
                      <dt className="text-brand-600">{t('transferReference')}</dt>
                      <dd className="text-right font-mono text-brand-900">{order.paymentReference}</dd>
                    </>
                  )}
                </dl>
              </Card>

              {isSeller && order.revenue && (
                <Card title={t('revenueTitle')}>
                  <RevenueBreakdown split={order.revenue.split} rates={order.revenue.rates} />
                </Card>
              )}

              {isSeller && order.artistShare != null && order.artistPayoutAccount && (
                <Card title={t('payoutTitle')}>
                  <dl className="grid grid-cols-2 gap-y-1.5 text-sm">
                    <dt className="text-brand-600">{t('orderArtistShare')}</dt>
                    <dd className="text-right font-medium tabular-nums text-brand-950">
                      {formatAmount(order.artistShare, order.currency)}
                    </dd>
                    <dt className="text-brand-600">{t('payoutStatus')}</dt>
                    <dd className="text-right text-brand-800">
                      {order.payout
                        ? t('payoutPaidOn', { date: formatDate(order.payout.paidAt, i18n.language) })
                        : t(payoutStage(order) === 'due' ? 'payoutDue' : 'payoutNotYet')}
                    </dd>
                  </dl>
                  <div className="mt-3 rounded-md bg-brand-50 px-3 py-2 text-sm">
                    {(order.payout?.iban ?? order.artistPayoutAccount.iban) ? (
                      <>
                        {(order.payout?.accountHolder ?? order.artistPayoutAccount.accountHolder) && (
                          <div className="flex items-center justify-between gap-2">
                            <p className="min-w-0 text-brand-900">
                              {order.payout?.accountHolder ?? order.artistPayoutAccount.accountHolder}
                            </p>
                            <CopyButton
                              value={(order.payout?.accountHolder ?? order.artistPayoutAccount.accountHolder)!}
                              what={t('transferAccountHolder')}
                            />
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <p className="min-w-0 break-all font-mono text-brand-800">
                            {formatIban((order.payout?.iban ?? order.artistPayoutAccount.iban)!)}
                          </p>
                          <CopyButton value={(order.payout?.iban ?? order.artistPayoutAccount.iban)!} what="IBAN" />
                        </div>
                      </>
                    ) : (
                      <p className="text-amber-900">{t('payoutNoIban')}</p>
                    )}
                    {order.payout?.note && <p className="mt-1 text-xs text-brand-600">{order.payout.note}</p>}
                  </div>
                  {user?.role === 'GALLERY_ADMIN' && payoutStage(order) === 'due' && (
                    <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setPayingArtist(true)}
                        className="rounded-md bg-brand-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-800"
                      >
                        {t('payoutMarkPaid')}
                      </button>
                    </div>
                  )}
                </Card>
              )}
            </div>
          </div>
        )}
      </div>

      {order && shipping && <ShipOrderModal order={order} onClose={() => setShipping(false)} />}

      {order && confirming && (
        <ConfirmModal
          message={t('myOrderConfirmDeliveryPrompt', { title: order.artwork.title })}
          confirmLabel={t('myOrderConfirmDelivery')}
          isSubmitting={confirmDelivery.isPending}
          onConfirm={() => confirmDelivery.mutate(order.id, { onSuccess: () => setConfirming(false) })}
          onCancel={() => setConfirming(false)}
        />
      )}

      {order && confirmingTransfer && (
        <ConfirmModal
          message={t('transferConfirmPrompt', {
            reference: order.paymentReference ?? '',
            amount: formatAmount(order.amount, order.currency),
          })}
          confirmLabel={t('transferConfirm')}
          isSubmitting={confirmTransfer.isPending}
          onConfirm={() => confirmTransfer.mutate(order.id, { onSuccess: () => setConfirmingTransfer(false) })}
          onCancel={() => setConfirmingTransfer(false)}
        />
      )}

      {order && cancellingTransfer && (
        <ConfirmModal
          message={t(isSeller ? 'transferCancelReservationPrompt' : 'transferCancelOrderPrompt', {
            title: order.artwork.title,
          })}
          confirmLabel={t(isSeller ? 'transferCancelReservation' : 'transferCancelOrder')}
          tone="danger"
          isSubmitting={cancelTransfer.isPending}
          onConfirm={() => cancelTransfer.mutate(order.id, { onSuccess: () => setCancellingTransfer(false) })}
          onCancel={() => setCancellingTransfer(false)}
        />
      )}

      {order && payingArtist && order.artistShare != null && (
        <PayArtistModal
          orderId={order.id}
          artworkTitle={order.artwork.title}
          amount={formatAmount(order.artistShare, order.currency)}
          account={order.artistPayoutAccount ?? { accountHolder: null, iban: null }}
          onClose={() => setPayingArtist(false)}
        />
      )}

      {order && refunding && (
        <ConfirmModal
          message={t('salesRefundPrompt', {
            title: order.artwork.title,
            amount: formatAmount(order.amount, order.currency),
          })}
          confirmLabel={t('salesRefund')}
          tone="danger"
          isSubmitting={refundOrder.isPending}
          onConfirm={() => refundOrder.mutate(order.id, { onSuccess: () => setRefunding(false) })}
          onCancel={() => setRefunding(false)}
        />
      )}
    </PanelLayout>
  );
}

function Card({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-lg bg-white p-4 shadow ring-1 ring-brand-200">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-brand-950">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Ordered → shipped → delivered, with dates; a refunded order shows that instead of the remaining steps. */
function OrderProgress({ order, locale }: { order: ApiOrderDetail; locale: string }) {
  const { t } = useTranslation();
  const stage = orderStage(order);
  const steps =
    stage === 'refunded' || stage === 'cancelled'
      ? [
          { key: 'orderStepOrdered', date: order.createdAt, done: true },
          { key: stage === 'refunded' ? 'orderStageRefunded' : 'orderStageCancelled', date: null, done: true, stop: true },
        ]
      : [
          { key: 'orderStepOrdered', date: order.createdAt, done: true },
          // A bank transfer has a step of its own before shipping: the money arriving.
          ...(order.paymentMethod === 'BANK_TRANSFER'
            ? [{ key: 'orderStepPaid', date: null, done: stage !== 'awaitingPayment' }]
            : []),
          { key: 'orderStepShipped', date: order.shipment?.shippedAt ?? null, done: !!order.shipment },
          { key: 'orderStepDelivered', date: order.shipment?.deliveredAt ?? null, done: stage === 'delivered' },
        ];

  return (
    <ol className="grid gap-3 sm:grid-flow-col sm:auto-cols-fr">
      {steps.map((step) => (
        <li key={step.key} className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
              'stop' in step ? 'bg-brand-200 text-brand-700' : step.done ? 'bg-green-600 text-white' : 'border-2 border-brand-200'
            }`}
          >
            {step.done && !('stop' in step) && <CheckIcon className="h-4 w-4" />}
          </span>
          <div className="min-w-0">
            <p className={`text-sm font-medium ${step.done ? 'text-brand-950' : 'text-brand-500'}`}>{t(step.key)}</p>
            {step.date && <p className="text-xs text-brand-500">{formatDate(step.date, locale)}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** One line telling this side what happens next. */
function OrderNotes({ order, isSeller }: { order: ApiOrderDetail; isSeller: boolean }) {
  const { t } = useTranslation();
  const stage = orderStage(order);
  let key: string | null = null;
  if (stage === 'awaitingPayment') key = isSeller ? 'transferAwaitedNoteSeller' : 'transferAwaitedNoteBuyer';
  else if (stage === 'toShip') key = isSeller ? 'salesToShipNote' : 'myOrderPreparingNote';
  else if (stage === 'refunded') key = isSeller ? 'salesRefundedNote' : 'myOrderRefundedNote';
  else if (stage === 'shipped') key = isSeller ? 'salesShippedNote' : 'myOrderShippedNote';
  if (!key) return null;
  return (
    <p
      className={`rounded-md px-3 py-2 text-sm ${
        stage === 'toShip' && isSeller ? 'bg-amber-50 font-medium text-amber-900' : 'bg-brand-50 text-brand-700'
      }`}
    >
      {t(key)}
    </p>
  );
}
