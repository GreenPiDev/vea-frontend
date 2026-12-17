import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRevenuePreview } from '../../../lib/api/domains/revenue';
import { SUPPORTED_CURRENCIES } from '../../../lib/currencies';
import GroupedAmountInput from '../../common/GroupedAmountInput';
import RevenueBreakdown from './RevenueBreakdown';

const DEBOUNCE_MS = 300;

/**
 * "What if an artwork sells for X?" at today's rates — computed by vea-api
 * with the very code that splits real sales, so the page can't disagree
 * with what an order will store. Card and bank transfer side by side.
 */
export default function RevenueCalculator() {
  const { t } = useTranslation();
  const [raw, setRaw] = useState('100000');
  const [currency, setCurrency] = useState<string>('TRY');
  const [minor, setMinor] = useState<number | null>(10_000_000);

  useEffect(() => {
    const id = window.setTimeout(() => {
      const value = Number(raw);
      setMinor(raw && Number.isFinite(value) && value > 0 ? Math.round(value * 100) : null);
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(id);
  }, [raw]);

  const { data, isError } = useRevenuePreview(minor, currency);

  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-3xl text-sm text-brand-100">{t('revenueCalculatorIntro')}</p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium text-brand-100">
          {t('revenuePrice')}
          <span className="mt-1 flex rounded-md bg-white ring-1 ring-brand-300 focus-within:ring-brand-600">
            <GroupedAmountInput
              value={raw}
              onValueChange={setRaw}
              className="w-44 rounded-l-md px-3 py-2 text-sm tabular-nums text-brand-950 focus:outline-none"
            />
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              aria-label={t('revenueCurrency')}
              className="rounded-r-md border-l border-brand-200 bg-brand-50 px-2 text-sm text-brand-900"
            >
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </span>
        </label>
      </div>

      {isError && <p className="text-sm text-red-300">{t('revenueLoadError')}</p>}

      {data && minor !== null && (
        <div className="grid gap-4 lg:grid-cols-2">
          {(['card', 'bankTransfer'] as const).map((key) => {
            const split = data[key];
            return (
              <section key={key} className="rounded-lg bg-white p-4 shadow ring-1 ring-brand-200">
                <h3 className="mb-3 font-semibold text-brand-950">
                  {t(key === 'card' ? 'buyNowMethodCard' : 'buyNowMethodTransfer')}
                </h3>
                {split ? (
                  <RevenueBreakdown split={split} />
                ) : (
                  <p className="text-sm text-brand-600">{t('revenueCalculatorTooSmall')}</p>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
