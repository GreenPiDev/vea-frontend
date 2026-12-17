import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import type { ApiOrder } from '../../../lib/api/domains/orders';
import { copyToClipboard } from '../../../lib/copyToClipboard';
import { CopyIcon } from '../../layout/icons';
import { formatDate } from '../orgDetailFormat';

/** Carrier, tracking number (copyable), the carrier's tracking link, and the delivery state. */
export default function ShipmentInfo({ order }: { order: ApiOrder }) {
  const { t, i18n } = useTranslation();
  const shipment = order.shipment;
  if (!shipment) return null;

  return (
    <div className="rounded-md border border-brand-200 bg-brand-50 px-3 py-2.5 text-sm">
      <p className="text-brand-700">
        {t('orderShippedWith', { carrier: shipment.carrierName, date: formatDate(shipment.shippedAt, i18n.language) })}
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-brand-600">{t('orderTrackingNumber')}</span>
        <span className="font-mono font-medium text-brand-950">{shipment.trackingNumber}</span>
        <button
          type="button"
          onClick={() => {
            void copyToClipboard(shipment.trackingNumber).then((ok) =>
              ok ? toast.success(t('orderTrackingCopied')) : toast.error(t('copyFailed')),
            );
          }}
          aria-label={t('orderTrackingCopy')}
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-brand-500 hover:bg-brand-100 hover:text-brand-900"
        >
          <CopyIcon className="h-4 w-4" />
        </button>
        {shipment.trackingUrl && (
          <a
            href={shipment.trackingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-brand-800 underline underline-offset-2 hover:text-brand-950"
          >
            {t('orderTrackLink')}
          </a>
        )}
      </div>
      {shipment.deliveredAt ? (
        <p className="mt-1 text-green-800">
          {t(shipment.deliveryConfirmation === 'AUTO' ? 'orderDeliveredAuto' : 'orderDeliveredOn', {
            date: formatDate(shipment.deliveredAt, i18n.language),
          })}
        </p>
      ) : (
        order.autoDeliveryAt && (
          <p className="mt-1 text-xs text-brand-500">
            {t('orderAutoDeliveryNote', { date: formatDate(order.autoDeliveryAt, i18n.language) })}
          </p>
        )
      )}
    </div>
  );
}
