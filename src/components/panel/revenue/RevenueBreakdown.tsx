import { useTranslation } from 'react-i18next';
import type { RevenueSnapshotRates, RevenueSplit } from '../../../lib/api/domains/revenue';
import { currentIntlLocale } from '../../../lib/i18n';
import { formatBps } from '../../../lib/revenueRates';
import { formatAmount } from '../offerDisplay';

interface RevenueBreakdownProps {
  split: RevenueSplit;
  /** The rates the sale was made at — shown next to each share. Omitted for totals over many sales. */
  rates?: Pick<RevenueSnapshotRates, 'artistShareBps' | 'cardFeeBps'> | null;
}

/**
 * Where the buyer's money went (one sale or a sum of sales): the artist,
 * Agora, Green Pi Enerji and iyzico — those four add up to the total paid.
 * The iyzico fee is opened up into the buyer's part and the pool's part.
 * Used on the order page (gallery admins) and the "Gelir Dağılımı" page.
 */
export default function RevenueBreakdown({ split, rates }: RevenueBreakdownProps) {
  const { t } = useTranslation();
  const locale = currentIntlLocale();
  const money = (minor: number) => formatAmount(minor, split.currency);
  const rate = (bps: number | undefined) => (rates && bps != null ? ` (${formatBps(bps, locale)})` : '');
  const card = split.providerFee > 0 || split.buyerFee > 0;

  const rows: { label: string; value: number; tone?: 'total' | 'part' }[] = [
    { label: t('revenueTotalPaid'), value: split.total, tone: 'total' as const },
    { label: t('revenueArtistShare') + rate(rates?.artistShareBps), value: split.artistShare },
    { label: t('revenueAgoraShare'), value: split.agoraShare },
    { label: t('revenueGreenPiShare'), value: split.greenPiShare },
    ...(card
      ? [
          { label: t('revenueProviderFee') + rate(rates?.cardFeeBps), value: split.providerFee },
          { label: t('revenueBuyerFeePart'), value: split.buyerFee, tone: 'part' as const },
          { label: t('revenuePoolFee'), value: split.poolFee, tone: 'part' as const },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-2 text-sm">
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5">
        {rows.map((row) => (
          <div key={row.label} className="contents">
            <dt
              className={
                row.tone === 'total'
                  ? 'font-medium text-brand-900'
                  : row.tone === 'part'
                    ? 'pl-3 text-brand-500'
                    : 'text-brand-600'
              }
            >
              {row.label}
            </dt>
            <dd
              className={`text-right tabular-nums ${
                row.tone === 'total'
                  ? 'font-semibold text-brand-950'
                  : row.tone === 'part'
                    ? 'text-brand-500'
                    : 'text-brand-800'
              }`}
            >
              {money(row.value)}
            </dd>
          </div>
        ))}
      </dl>
      {split.buyerFee > 0 && (
        <p className="text-xs text-brand-500">
          {t('revenuePriceNote', { price: money(split.price), fee: money(split.buyerFee) })}
        </p>
      )}
    </div>
  );
}
