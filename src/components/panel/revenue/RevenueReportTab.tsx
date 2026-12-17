import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRevenueReport, type RevenueReportRow, type RevenueTotals } from '../../../lib/api/domains/revenue';
import GenericTable, { type GenericTableColumn } from '../../common/GenericTable';
import { formatAmount } from '../offerDisplay';
import { formatDate } from '../orgDetailFormat';
import RevenueBreakdown from './RevenueBreakdown';

/**
 * Completed sales and their split: totals per currency (never added across
 * currencies), then one row per sale — a row opens its full breakdown with
 * the rates it was sold at.
 */
export default function RevenueReportTab() {
  const { t, i18n } = useTranslation();
  const { data, isLoading, isError } = useRevenueReport();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (isError) return <p className="text-sm text-red-300">{t('revenueLoadError')}</p>;

  const money = (row: RevenueReportRow, pick: (s: NonNullable<RevenueReportRow['split']>) => number) =>
    row.split ? formatAmount(pick(row.split), row.currency) : '—';

  const columns: GenericTableColumn<RevenueReportRow>[] = [
    {
      key: 'date',
      header: t('orderColDate'),
      render: (row) => formatDate(row.paidAt, i18n.language),
      cellClassName: 'whitespace-nowrap',
    },
    {
      key: 'artwork',
      header: t('orderColArtwork'),
      render: (row) => (
        <span>
          <span className="block font-medium text-brand-950">{row.artwork.title}</span>
          <span className="block text-xs text-brand-600">{row.artwork.artistName}</span>
        </span>
      ),
    },
    {
      key: 'method',
      header: t('orderPaymentMethod'),
      render: (row) => t(row.paymentMethod === 'BANK_TRANSFER' ? 'buyNowMethodTransfer' : 'buyNowMethodCard'),
    },
    {
      key: 'total',
      header: t('revenueTotalPaid'),
      render: (row) => (row.split ? money(row, (s) => s.total) : formatAmount(row.amount, row.currency)),
      cellClassName: 'text-right tabular-nums',
      headerClassName: 'text-right',
    },
    {
      key: 'artist',
      header: t('revenueArtistShare'),
      render: (row) => money(row, (s) => s.artistShare),
      cellClassName: 'text-right tabular-nums',
      headerClassName: 'text-right',
    },
    {
      key: 'fee',
      header: t('revenueProviderFee'),
      render: (row) => money(row, (s) => s.providerFee),
      cellClassName: 'text-right tabular-nums text-brand-600',
      headerClassName: 'text-right',
    },
    {
      key: 'agora',
      header: t('revenueAgoraShare'),
      render: (row) => money(row, (s) => s.agoraShare),
      cellClassName: 'text-right tabular-nums',
      headerClassName: 'text-right',
    },
    {
      key: 'greenPi',
      header: t('revenueGreenPiShare'),
      render: (row) => money(row, (s) => s.greenPiShare),
      cellClassName: 'text-right tabular-nums',
      headerClassName: 'text-right',
    },
    {
      key: 'payout',
      header: t('orderColPayout'),
      render: (row) =>
        row.artistPaidAt ? t('payoutPaidOn', { date: formatDate(row.artistPaidAt, i18n.language) }) : t('payoutNotPaid'),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-3xl text-sm text-brand-100">{t('revenueReportIntro')}</p>

      {data && data.totals.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          {data.totals.map((totals) => (
            <TotalsCard key={totals.currency} totals={totals} />
          ))}
        </div>
      )}

      {data && data.withoutSplit > 0 && (
        <p className="text-sm text-amber-200">{t('revenueWithoutSplit', { count: data.withoutSplit })}</p>
      )}

      <GenericTable
        columns={columns}
        data={data?.rows}
        isLoading={isLoading}
        getRowKey={(row) => row.id}
        emptyMessage={t('revenueReportEmpty')}
        expandable={{
          isExpanded: (row) => row.id === expandedId,
          onToggle: (row) => setExpandedId((id) => (id === row.id ? null : row.id)),
          renderExpanded: (row) =>
            row.split ? (
              <div className="max-w-md">
                <RevenueBreakdown split={row.split} rates={row.rates} />
              </div>
            ) : (
              <p className="text-sm text-brand-600">{t('revenueNoSplitForOrder')}</p>
            ),
        }}
      />
    </div>
  );
}

function TotalsCard({ totals }: { totals: RevenueTotals }) {
  const { t } = useTranslation();
  return (
    <section className="rounded-lg bg-white p-4 shadow ring-1 ring-brand-200">
      <h3 className="mb-3 flex items-baseline justify-between gap-3 font-semibold text-brand-950">
        <span>{t('revenueTotalsTitle', { currency: totals.currency })}</span>
        <span className="text-sm font-normal text-brand-600">{t('revenueSalesCount', { count: totals.count })}</span>
      </h3>
      <RevenueBreakdown split={{ ...totals, method: 'CARD' }} />
    </section>
  );
}
