import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useRevenueSettings,
  useSaveRevenueSettings,
  type RevenueRates,
  type RevenueSettings,
} from '../../../lib/api/domains/revenue';
import { SUPPORTED_CURRENCIES } from '../../../lib/currencies';
import { currentIntlLocale } from '../../../lib/i18n';
import {
  amountToMinor,
  bpsToPercent,
  decimalSeparatorOf,
  formatBps,
  minorToAmount,
  normalizeDecimalInput,
  percentToBps,
} from '../../../lib/revenueRates';
import ConfirmModal from '../../common/ConfirmModal';
import { formatDate } from '../orgDetailFormat';

type PercentField = 'artistShareBps' | 'cardFeeBps' | 'buyerFeeShareBps' | 'agoraShareBps' | 'greenPiTaxBps';

const PERCENT_FIELDS: { key: PercentField; label: string; hint: string }[] = [
  { key: 'artistShareBps', label: 'revenueRateArtist', hint: 'revenueRateArtistHint' },
  { key: 'cardFeeBps', label: 'revenueRateCardFee', hint: 'revenueRateCardFeeHint' },
  { key: 'buyerFeeShareBps', label: 'revenueRateBuyerShare', hint: 'revenueRateBuyerShareHint' },
  { key: 'agoraShareBps', label: 'revenueRateAgora', hint: 'revenueRateAgoraHint' },
  { key: 'greenPiTaxBps', label: 'revenueRateGreenPiTax', hint: 'revenueRateGreenPiTaxHint' },
];

interface FormValues {
  percents: Record<PercentField, string>;
  fixedFees: Record<string, string>;
}

function toForm(rates: RevenueRates, separator: string): FormValues {
  return {
    percents: Object.fromEntries(
      PERCENT_FIELDS.map(({ key }) => [key, bpsToPercent(rates[key], separator)]),
    ) as Record<PercentField, string>,
    fixedFees: Object.fromEntries(
      SUPPORTED_CURRENCIES.map((c) => [c, minorToAmount(rates.cardFixedFees[c] ?? 0, separator)]),
    ),
  };
}

/** The form's rates, or null while any field is invalid. */
function fromForm(values: FormValues): RevenueRates | null {
  const bps = Object.fromEntries(PERCENT_FIELDS.map(({ key }) => [key, percentToBps(values.percents[key])]));
  const fees = Object.fromEntries(SUPPORTED_CURRENCIES.map((c) => [c, amountToMinor(values.fixedFees[c] ?? '')]));
  if (Object.values(bps).some((v) => v === null) || Object.values(fees).some((v) => v === null)) return null;
  // A 100 % card fee has no finite total.
  if ((bps.cardFeeBps as number) >= 10_000) return null;
  return { ...(bps as Record<PercentField, number>), cardFixedFees: fees as Record<string, number> };
}

/**
 * The revenue-sharing rates. Saving adds a new version (vea-api never edits
 * a saved set); it applies to sales from then on — every order keeps the
 * rates it was sold at.
 */
export default function RevenueRatesForm() {
  const { data } = useRevenueSettings();
  if (!data) return null;
  // Re-mounts with the saved values after a save (key = version).
  return <RatesForm key={data.updatedAt ?? 'defaults'} settings={data} />;
}

function RatesForm({ settings }: { settings: RevenueSettings }) {
  const { t, i18n } = useTranslation();
  const locale = currentIntlLocale();
  const separator = decimalSeparatorOf(locale);
  const save = useSaveRevenueSettings();
  const [values, setValues] = useState<FormValues>(() => toForm(settings.rates, separator));
  const [showErrors, setShowErrors] = useState(false);
  const [confirming, setConfirming] = useState<RevenueRates | null>(null);

  const parsed = fromForm(values);
  const percentInvalid = (key: PercentField) =>
    percentToBps(values.percents[key]) === null || (key === 'cardFeeBps' && percentToBps(values.percents[key]) === 10_000);
  const artistBps = percentToBps(values.percents.artistShareBps);
  const agoraBps = percentToBps(values.percents.agoraShareBps);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!parsed) {
      setShowErrors(true);
      return;
    }
    setConfirming(parsed);
  }

  const input =
    'w-24 rounded-md border border-brand-300 bg-white px-3 py-2 text-right text-sm tabular-nums text-brand-950 focus:border-brand-600 focus:outline-none';

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <p className="text-sm text-brand-100">{t('revenueRatesIntro')}</p>
      <p className="text-xs text-brand-300">
        {settings.updatedAt
          ? t('revenueRatesUpdated', {
              date: formatDate(settings.updatedAt, i18n.language),
              who: settings.history[0]?.createdBy?.name || settings.history[0]?.createdBy?.email || '—',
            })
          : t('revenueRatesDefaultsInUse')}
      </p>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4 rounded-lg bg-white p-5 shadow ring-1 ring-brand-200">
        {PERCENT_FIELDS.map(({ key, label, hint }) => (
          <div key={key} className="flex flex-wrap items-start justify-between gap-3 border-b border-brand-100 pb-4 last:border-0">
            <label htmlFor={`rate-${key}`} className="min-w-0 flex-1 text-sm">
              <span className="block font-medium text-brand-950">{t(label)}</span>
              <span className="block text-brand-600">
                {key === 'artistShareBps' && artistBps !== null
                  ? t(hint, { pool: formatBps(10_000 - artistBps, locale) })
                  : key === 'agoraShareBps' && agoraBps !== null
                    ? t(hint, { greenPi: formatBps(10_000 - agoraBps, locale) })
                    : t(hint)}
              </span>
            </label>
            <span className="flex flex-col items-end">
              <span className="flex items-center gap-1.5 text-sm text-brand-700">
                %
                <input
                  id={`rate-${key}`}
                  inputMode="decimal"
                  value={values.percents[key]}
                  onChange={(e) =>
                    setValues((v) => ({
                      ...v,
                      percents: { ...v.percents, [key]: normalizeDecimalInput(e.target.value, separator) },
                    }))
                  }
                  aria-invalid={showErrors && percentInvalid(key)}
                  className={input}
                />
              </span>
              {showErrors && percentInvalid(key) && (
                <span className="mt-1 text-xs text-red-600">{t('revenueRateInvalid')}</span>
              )}
            </span>
          </div>
        ))}

        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium text-brand-950">{t('revenueRateFixedFee')}</legend>
          <p className="text-sm text-brand-600">{t('revenueRateFixedFeeHint')}</p>
          <div className="mt-1 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SUPPORTED_CURRENCIES.map((currency) => {
              const invalid = showErrors && amountToMinor(values.fixedFees[currency] ?? '') === null;
              return (
                <label key={currency} className="text-sm text-brand-700">
                  <span className="block font-medium">{currency}</span>
                  <input
                    inputMode="decimal"
                    value={values.fixedFees[currency] ?? ''}
                    onChange={(e) =>
                      setValues((v) => ({
                        ...v,
                        fixedFees: { ...v.fixedFees, [currency]: normalizeDecimalInput(e.target.value, separator) },
                      }))
                    }
                    aria-invalid={invalid}
                    className={`${input} mt-1 w-full`}
                  />
                  {invalid && <span className="mt-1 block text-xs text-red-600">{t('revenueRateInvalid')}</span>}
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => {
              setValues(toForm(settings.defaults, separator));
              setShowErrors(false);
            }}
            className="rounded-md border border-brand-300 px-4 py-2 text-sm text-brand-800 hover:bg-brand-50"
          >
            {t('revenueRatesResetDefaults')}
          </button>
          <button
            type="submit"
            disabled={save.isPending}
            className="rounded-md bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-50"
          >
            {t('revenueRatesSave')}
          </button>
        </div>
      </form>

      {settings.history.length > 1 && (
        <section>
          <h3 className="mb-2 text-sm font-semibold text-white">{t('revenueRatesHistory')}</h3>
          <ul className="flex flex-col gap-1 text-xs text-brand-200">
            {settings.history.map((entry) => (
              <li key={entry.id}>
                {formatDate(entry.createdAt, i18n.language)} · {entry.createdBy?.name || entry.createdBy?.email || '—'} ·{' '}
                {t('revenueRatesHistoryLine', {
                  artist: formatBps(entry.rates.artistShareBps, locale),
                  fee: formatBps(entry.rates.cardFeeBps, locale),
                  buyer: formatBps(entry.rates.buyerFeeShareBps, locale),
                  agora: formatBps(entry.rates.agoraShareBps, locale),
                  tax: formatBps(entry.rates.greenPiTaxBps, locale),
                })}
              </li>
            ))}
          </ul>
        </section>
      )}

      {confirming && (
        <ConfirmModal
          message={t('revenueRatesConfirm')}
          confirmLabel={t('revenueRatesSave')}
          isSubmitting={save.isPending}
          onConfirm={() => save.mutate(confirming, { onSuccess: () => setConfirming(null) })}
          onCancel={() => setConfirming(null)}
        />
      )}
    </div>
  );
}
