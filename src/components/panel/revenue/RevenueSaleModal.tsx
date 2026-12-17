import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { RevenueReportRow } from '../../../lib/api/domains/revenue';
import { formatDate } from '../orgDetailFormat';
import RevenueBreakdown from './RevenueBreakdown';

interface RevenueSaleModalProps {
  row: RevenueReportRow;
  onClose: () => void;
}

/** One sale's full split, with the rates it was sold at. */
export default function RevenueSaleModal({ row, onClose }: RevenueSaleModalProps) {
  const { t, i18n } = useTranslation();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="revenue-sale-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-full w-full max-w-md overflow-y-auto rounded-lg bg-white p-5 shadow-lg"
      >
        <h3 id="revenue-sale-title" className="text-base font-semibold text-brand-950">
          {row.artwork.title}
        </h3>
        <p className="text-sm text-brand-600">{row.artwork.artistName}</p>
        <p className="mt-2 border-b border-brand-100 pb-3 text-xs text-brand-600">
          {formatDate(row.paidAt, i18n.language)} ·{' '}
          {t(row.paymentMethod === 'BANK_TRANSFER' ? 'buyNowMethodTransfer' : 'buyNowMethodCard')} ·{' '}
          {row.artistPaidAt
            ? t('payoutPaidOn', { date: formatDate(row.artistPaidAt, i18n.language) })
            : t('payoutNotPaid')}
        </p>
        <div className="mt-3">
          {row.split ? (
            <RevenueBreakdown split={row.split} rates={row.rates} />
          ) : (
            <p className="text-sm text-brand-600">{t('revenueNoSplitForOrder')}</p>
          )}
        </div>
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="rounded-md border border-brand-300 px-3 py-1.5 text-sm text-brand-700 hover:bg-brand-100"
          >
            {t('commonClose')}
          </button>
        </div>
      </div>
    </div>
  );
}
