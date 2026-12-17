import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRevenueReport, type RevenueReportRow, type RevenueTotals } from '../../../lib/api/domains/revenue';
import GenericTable, { type GenericTableColumn } from '../../common/GenericTable';
import KpiCard from '../../common/KpiCard';
import { formatAmount } from '../offerDisplay';
import { formatDate } from '../orgDetailFormat';
import RevenueSaleModal from './RevenueSaleModal';

/**
 * Completed sales and their split: a KPI row of totals per currency (never
 * added across currencies), then one row per sale — a row click opens its full
 * breakdown in a modal, with the rates it was sold at.
 */
export default function RevenueReportTab() {
  const { t, i18n } = useTranslation();
  const { data, isLoading, isError } = useRevenueReport();
  const [openId, setOpenId] = useState<string | null>(null);
  // Looked up by id so an open modal follows a refetch (e.g. the artist gets paid).
  const openRow = data?.rows.find((row) => row.id === openId);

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
        // A button so the row's modal is reachable from the keyboard too.
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpenId(row.id);
          }}
          className="cursor-pointer text-left max-md:text-right"
        >
          <span className="block font-medium text-brand-950">{row.artwork.title}</span>
          <span className="block text-xs text-brand-600">{row.artwork.artistName}</span>
        </button>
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
      <p className="text-sm text-brand-100">{t('revenueReportIntro')}</p>

      {data?.totals.map((totals) => (
        <TotalsRow key={totals.currency} totals={totals} />
      ))}

      {data && data.withoutSplit > 0 && (
        <p className="text-sm text-amber-200">{t('revenueWithoutSplit', { count: data.withoutSplit })}</p>
      )}

      <GenericTable
        columns={columns}
        data={data?.rows}
        isLoading={isLoading}
        getRowKey={(row) => row.id}
        emptyMessage={t('revenueReportEmpty')}
        onRowClick={(row) => setOpenId(row.id)}
      />

      {openRow && <RevenueSaleModal row={openRow} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function TotalsRow({ totals }: { totals: RevenueTotals }) {
  const { t } = useTranslation();
  const money = (minor: number) => formatAmount(minor, totals.currency);
  // Seller + Agora + Green Pi + iyzico add up to what the buyers paid.
  return (
    <section className="flex flex-col gap-2">
      <h3 className="flex items-baseline gap-3 font-semibold text-white">
        <span>{t('revenueTotalsTitle', { currency: totals.currency })}</span>
        <span className="text-sm font-normal text-brand-200">{t('revenueSalesCount', { count: totals.count })}</span>
      </h3>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <KpiCard label={t('revenueTotalPaid')} value={money(totals.total)} />
        <KpiCard label={t('revenueArtistShare')} value={money(totals.artistShare)} />
        <KpiCard label={t('revenueAgoraShare')} value={money(totals.agoraShare)} />
        <KpiCard label={t('revenueGreenPiShare')} value={money(totals.greenPiShare)} />
        <KpiCard
          label={t('revenueProviderFee')}
          value={money(totals.providerFee)}
          hint={
            totals.providerFee > 0
              ? `${t('revenueBuyerFeePart')}: ${money(totals.buyerFee)} · ${t('revenuePoolFee')}: ${money(totals.poolFee)}`
              : undefined
          }
        />
      </div>
    </section>
  );
}
