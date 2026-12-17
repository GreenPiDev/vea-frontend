import { useTranslation } from 'react-i18next';
import type { RevenueSnapshotRates, RevenueSplit } from '../../../lib/api/domains/revenue';
import { currentIntlLocale } from '../../../lib/i18n';
import { formatBps } from '../../../lib/revenueRates';
import { formatAmount } from '../offerDisplay';

interface RevenueBreakdownProps {
  split: RevenueSplit;
  /** The rates the sale was made at — shown next to each share. Omitted for totals over many sales. */
  rates?: Pick<RevenueSnapshotRates, 'artistShareBps' | 'cardFeeBps' | 'agoraShareBps' | 'greenPiTaxBps'> | null;
}

/**
 * How one sale's money (or a sum of sales) was shared out: what the buyer
 * paid, the card fee and who carried it, the artist's share, and the net
 * pool split between Agora and Green Pi Enerji (after its notional tax).
 * Used on the order page (gallery admins) and the "Gelir Dağılımı" page.
 */
export default function RevenueBreakdown({ split, rates }: RevenueBreakdownProps) {
  const { t } = useTranslation();
  const locale = currentIntlLocale();
  const money = (minor: number) => formatAmount(minor, split.currency);
  const rate = (bps: number | undefined) => (rates && bps != null ? ` (${formatBps(bps, locale)})` : '');
  const card = split.providerFee > 0 || split.buyerFee > 0;

  const rows: { label: string; value: number; tone?: 'total' | 'muted' | 'minus'; indent?: boolean }[] = [
    { label: t('revenuePrice'), value: split.price },
    ...(split.buyerFee > 0 ? [{ label: t('revenueBuyerFee'), value: split.buyerFee, indent: true }] : []),
    { label: t('revenueTotalPaid'), value: split.total, tone: 'total' as const },
    { label: t('revenueArtistShare') + rate(rates?.artistShareBps), value: split.artistShare },
    { label: t('revenuePool'), value: split.pool },
    ...(card
      ? [
          { label: t('revenueProviderFee') + rate(rates?.cardFeeBps), value: split.providerFee, tone: 'muted' as const },
          { label: t('revenuePoolFee'), value: split.poolFee, tone: 'minus' as const, indent: true },
        ]
      : []),
    { label: t('revenueNetPool'), value: split.netPool, tone: 'total' as const },
    { label: t('revenueAgoraShare') + rate(rates?.agoraShareBps), value: split.agoraShare },
    { label: t('revenueGreenPiShare'), value: split.greenPiShare },
    {
      label: t('revenueGreenPiTax') + rate(rates?.greenPiTaxBps),
      value: split.greenPiTax,
      tone: 'minus' as const,
      indent: true,
    },
    { label: t('revenueGreenPiNet'), value: split.greenPiNet, tone: 'total' as const },
  ];

  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
      {rows.map((row) => (
        <div key={row.label} className="contents">
          <dt
            className={`${row.indent ? 'pl-3 ' : ''}${
              row.tone === 'total' ? 'font-medium text-brand-900' : 'text-brand-600'
            }`}
          >
            {row.label}
          </dt>
          <dd
            className={`text-right tabular-nums ${
              row.tone === 'total'
                ? 'font-semibold text-brand-950'
                : row.tone === 'muted'
                  ? 'text-brand-500'
                  : 'text-brand-800'
            }`}
          >
            {row.tone === 'minus' ? `−${money(row.value)}` : money(row.value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
