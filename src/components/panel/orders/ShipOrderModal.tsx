import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useCarriers, useShipOrder, type ApiOrder } from '../../../lib/api/domains/orders';

const TRACKING_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 -]{2,59}$/;

/**
 * "Kargoya verdim" — or, for an order already on its way, a correction of the
 * carrier/tracking number (allowed until delivery). The buyer is notified and
 * e-mailed either way. Carriers come from the backend (GET /orders/carriers).
 */
export default function ShipOrderModal({ order, onClose }: { order: ApiOrder; onClose: () => void }) {
  const { t } = useTranslation();
  const carriers = useCarriers(true);
  const shipOrder = useShipOrder();
  const [carrier, setCarrier] = useState(order.shipment?.carrier ?? '');
  const [trackingNumber, setTrackingNumber] = useState(order.shipment?.trackingNumber ?? '');
  const [showErrors, setShowErrors] = useState(false);

  const isCorrection = order.status === 'SHIPPED';
  const trackingValid = TRACKING_PATTERN.test(trackingNumber.trim());
  const valid = carrier !== '' && trackingValid;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!valid) {
      setShowErrors(true);
      return;
    }
    shipOrder.mutate({ orderId: order.id, carrier, trackingNumber: trackingNumber.trim() }, { onSuccess: onClose });
  }

  const input =
    'mt-1 w-full rounded-md border border-brand-300 bg-white px-3 py-2 text-sm text-brand-950 focus:border-brand-600 focus:outline-none';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        noValidate
        role="dialog"
        aria-modal="true"
        aria-labelledby="ship-order-title"
        className="w-full max-w-md rounded-lg bg-white p-5 shadow-lg"
      >
        <h3 id="ship-order-title" className="text-base font-semibold text-brand-950">
          {t(isCorrection ? 'orderShipEditTitle' : 'orderShipTitle')}
        </h3>
        <p className="mt-1 text-sm text-brand-600">{order.artwork.title}</p>

        <label htmlFor="ship-carrier" className="mt-4 block text-sm font-medium text-brand-900">
          {t('orderCarrier')}
        </label>
        <select
          id="ship-carrier"
          value={carrier}
          onChange={(e) => setCarrier(e.target.value)}
          disabled={carriers.isLoading}
          className={input}
        >
          <option value="">{t('orderCarrierPlaceholder')}</option>
          {carriers.data?.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code === 'OTHER' ? t('orderCarrierOther') : c.name}
            </option>
          ))}
        </select>
        {showErrors && carrier === '' && <p className="mt-1 text-sm text-red-600">{t('orderCarrierRequired')}</p>}

        <label htmlFor="ship-tracking" className="mt-3 block text-sm font-medium text-brand-900">
          {t('orderTrackingNumber')}
        </label>
        <input
          id="ship-tracking"
          value={trackingNumber}
          onChange={(e) => setTrackingNumber(e.target.value)}
          maxLength={60}
          autoComplete="off"
          className={`${input} font-mono`}
        />
        {showErrors && !trackingValid && <p className="mt-1 text-sm text-red-600">{t('orderTrackingInvalid')}</p>}

        <p className="mt-3 text-xs text-brand-500">{t(isCorrection ? 'orderShipEditHint' : 'orderShipHint')}</p>

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-brand-300 px-3 py-1.5 text-sm text-brand-700 hover:bg-brand-100"
          >
            {t('commonCancel')}
          </button>
          <button
            type="submit"
            disabled={shipOrder.isPending}
            className="rounded-md bg-brand-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-50"
          >
            {t(isCorrection ? 'orderShipEditSubmit' : 'orderShipSubmit')}
          </button>
        </div>
      </form>
    </div>
  );
}
