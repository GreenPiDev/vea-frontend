import { useTranslation } from 'react-i18next';
import type { RevenueSettings } from '../../../lib/api/domains/revenue';
import { SUPPORTED_CURRENCIES } from '../../../lib/currencies';
import { currentIntlLocale } from '../../../lib/i18n';
import { formatBps } from '../../../lib/revenueRates';
import GenericTable, { type GenericTableColumn } from '../../common/GenericTable';
import { formatAmount } from '../offerDisplay';
import { formatDateTime } from '../orgDetailFormat';

type Entry = RevenueSettings['history'][number];

/** Every saved rate set, newest first (as vea-api returns them). */
export default function RevenueRatesHistory({ history }: { history: Entry[] }) {
  const { t, i18n } = useTranslation();
  const locale = currentIntlLocale();

  const percent = (key: string, header: string, pick: (rates: Entry['rates']) => number): GenericTableColumn<Entry> => ({
    key,
    header: t(header),
    render: (entry) => formatBps(pick(entry.rates), locale),
    cellClassName: 'text-right tabular-nums',
    headerClassName: 'text-right',
  });

  const columns: GenericTableColumn<Entry>[] = [
    {
      key: 'date',
      header: t('orderColDate'),
      render: (entry) => formatDateTime(entry.createdAt, i18n.language),
      cellClassName: 'whitespace-nowrap',
    },
    {
      key: 'who',
      header: t('revenueRatesColWho'),
      render: (entry) => entry.createdBy?.name || entry.createdBy?.email || '—',
    },
    percent('artist', 'revenueArtistShare', (r) => r.artistShareBps),
    percent('fee', 'revenueRateCardFee', (r) => r.cardFeeBps),
    percent('buyer', 'revenueRatesColBuyerShare', (r) => r.buyerFeeShareBps),
    percent('agora', 'revenueAgoraShare', (r) => r.agoraShareBps),
    percent('tax', 'revenueRatesColTax', (r) => r.greenPiTaxBps),
    {
      key: 'fixedFee',
      header: t('revenueRatesColFixedFee'),
      render: (entry) =>
        SUPPORTED_CURRENCIES.filter((c) => entry.rates.cardFixedFees[c])
          .map((c) => formatAmount(entry.rates.cardFixedFees[c], c))
          .join(' · ') || '—',
      cellClassName: 'text-right tabular-nums',
      headerClassName: 'text-right',
    },
  ];

  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold text-white">{t('revenueRatesHistory')}</h3>
      <GenericTable columns={columns} data={history} getRowKey={(entry) => entry.id} emptyMessage={t('revenueRatesDefaultsInUse')} />
    </section>
  );
}
