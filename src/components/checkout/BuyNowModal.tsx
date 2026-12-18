import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { ArtworkInfo } from '../../lib/artworkInfo';
import { ApiError } from '../../lib/api/client';
import {
  useStartBuyNow,
  type BankTransferInstructions,
  type BuyNowAvailability,
  type PaymentMethod,
} from '../../lib/api/domains/checkout';
import { useAuth } from '../../lib/auth/AuthContext';
import { orderDetailPath } from '../../lib/orderRoutes';
import BankTransferDetails from './BankTransferDetails';
import PhoneInput from '../common/PhoneInput';
import { sanitizeNationalNumber } from '../../lib/phone';
import { useAddresses, useAddressMutations, type ApiAddress } from '../../lib/api/domains/account';
import {
  EMPTY_INVOICE_FORM,
  toInvoicePayload,
  validateInvoiceForm,
  type InvoiceField,
  type InvoiceFormValues,
} from '../../lib/invoiceForm';
import InvoiceFields from './InvoiceFields';
import {
  EMPTY_BUY_NOW_FORM,
  buyNowErrorKey,
  fillFromAddress,
  fillFromUser,
  toBuyNowPayload,
  validateBuyNowForm,
  type BuyNowField,
  type BuyNowFormValues,
} from '../../lib/buyNowForm';
import { saveCheckoutReturn } from '../../lib/checkoutReturn';
import { currentIntlLocale } from '../../lib/i18n';
import { CloseIcon, InfoIcon } from '../layout/icons';

interface BuyNowModalProps {
  artwork: ArtworkInfo;
  /** In-app page to offer the buyer after paying on iyzico. */
  returnPath: string;
  onClose: () => void;
  /** A 409 (someone else is paying / it sold meanwhile) — the card refreshes its availability. */
  onConflict: () => void;
  /** Which ways to pay are open for this artwork (from the availability check). */
  methods: { card: boolean; bankTransfer: boolean };
  /** What each method costs the buyer (card adds their share of the card fee). Missing → the list price. */
  quote?: BuyNowAvailability['quote'];
  fullscreen?: boolean;
}

/**
 * "Hemen Al": who's buying, where the artwork goes, and how they pay —
 * card (off to iyzico's hosted page; card data never touches vea) or bank
 * transfer (the artwork is held for 2 business days; the gallery's IBAN and
 * a payment code are shown here and e-mailed). Opened over ArtworkDetailCard;
 * price, currency and seller are fixed server-side.
 */
export default function BuyNowModal({
  artwork,
  returnPath,
  onClose,
  onConflict,
  methods,
  quote,
  fullscreen = false,
}: BuyNowModalProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const startBuyNow = useStartBuyNow();
  const [method, setMethod] = useState<PaymentMethod>(methods.card ? 'CARD' : 'BANK_TRANSFER');
  // Bank transfer started: the instructions replace the form.
  const [transfer, setTransfer] = useState<{
    offerId: string;
    details: BankTransferInstructions;
  } | null>(null);
  const [values, setValues] = useState<BuyNowFormValues>(() => fillFromUser(EMPTY_BUY_NOW_FORM, user));
  const [invoice, setInvoice] = useState<InvoiceFormValues>(EMPTY_INVOICE_FORM);
  const [invoiceErrors, setInvoiceErrors] = useState<Partial<Record<InvoiceField, string>>>({});
  const { data: addresses } = useAddresses();
  const { createQuietly } = useAddressMutations();
  // The saved address the form currently shows unchanged; null = typed by hand.
  const [addressId, setAddressId] = useState<string | null>(null);
  const [saveAddress, setSaveAddress] = useState(true);
  const edited = useRef(false);
  const [errors, setErrors] = useState<Partial<Record<BuyNowField, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Stays true after success too: the browser is leaving for iyzico.
  const [redirecting, setRedirecting] = useState(false);

  const money = (minor: number) =>
    artwork.currency
      ? new Intl.NumberFormat(currentIntlLocale(), { style: 'currency', currency: artwork.currency }).format(
          minor / 100,
        )
      : null;
  // What the buyer pays with each method — shown before they commit. Card:
  // the price + their share of the card fee; bank transfer: the price.
  const totalFor = (m: PaymentMethod): number | null =>
    (m === 'CARD' ? quote?.card?.total : quote?.bankTransfer.total) ?? artwork.priceAmount ?? null;
  const total = totalFor(method);
  const priceLabel = total != null ? money(total) : null;
  const cardFee = method === 'CARD' ? (quote?.card?.buyerFee ?? 0) : 0;

  function applyAddress(address: ApiAddress) {
    edited.current = true;
    setValues((v) => fillFromAddress(v, address));
    setAddressId(address.id);
    setErrors({});
    setSubmitError(null);
  }

  // The default address, once the list is here — unless the buyer already started typing.
  useEffect(() => {
    if (addresses?.[0] && !edited.current) applyAddress(addresses[0]);
  }, [addresses]);

  function typeNewAddress() {
    setAddressId(null);
    setValues((v) => ({ ...v, address: '', city: '', zipCode: '', country: EMPTY_BUY_NOW_FORM.country }));
  }

  function setField(field: BuyNowField, value: string) {
    edited.current = true;
    // Changing where it goes makes it a different address from the saved one.
    if (field === 'address' || field === 'city' || field === 'zipCode' || field === 'country') setAddressId(null);
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((e) => (e[field] ? { ...e, [field]: undefined } : e));
    setSubmitError(null);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!artwork.artworkId || startBuyNow.isPending || redirecting) return;
    const found = validateBuyNowForm(values, method);
    const foundInvoice = validateInvoiceForm(invoice);
    setErrors(found);
    setInvoiceErrors(foundInvoice);
    if (Object.keys(found).length > 0 || Object.keys(foundInvoice).length > 0) return;

    const locale = i18n.language === 'en' ? 'en' : 'tr';
    const payload = toBuyNowPayload(values, locale, method);
    startBuyNow.mutate(
      {
        artworkId: artwork.artworkId,
        payload: { ...payload, invoice: toInvoicePayload(invoice, payload) },
      },
      {
        onSuccess: async (started) => {
          // Before leaving for iyzico, or the request is cut off. Failing to save never blocks the purchase.
          if (!addressId && saveAddress) {
            setRedirecting(true);
            const { name, surname, phone, address, city, country, zipCode } = payload;
            await createQuietly({
              title: t('addressDefaultTitle'),
              name,
              surname,
              phone,
              address,
              city,
              country,
              ...(zipCode && { zipCode }),
            }).catch(() => {});
          }
          if (started.method === 'BANK_TRANSFER') {
            setRedirecting(false);
            setTransfer({
              offerId: started.offerId,
              details: started.bankTransfer,
            });
            return;
          }
          setRedirecting(true);
          saveCheckoutReturn({
            path: returnPath,
            offerId: started.offerId,
          });
          window.location.assign(started.paymentPageUrl);
        },
        onError: (error) => {
          const status = error instanceof ApiError ? error.status : undefined;
          setSubmitError(buyNowErrorKey(status));
          if (status === 409) onConflict();
        },
      },
    );
  }

  const busy = startBuyNow.isPending || redirecting;
  const label = 'text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-500';
  const input =
    'mt-1 w-full rounded-lg border border-brand-300 bg-white px-3 py-2.5 text-base text-brand-950 outline-none transition-shadow focus:border-brand-600 focus:ring-2 focus:ring-brand-200 aria-[invalid=true]:border-red-400';

  function field(
    name: BuyNowField,
    labelKey: string,
    props: {
      autoComplete?: string;
      inputMode?: 'numeric' | 'tel' | 'text';
      maxLength?: number;
      hintKey?: string;
      wide?: boolean;
    } = {},
  ) {
    const id = `buy-now-${name}`;
    const error = errors[name];
    return (
      <div className={props.wide ? '@md:col-span-2' : undefined}>
        <label htmlFor={id} className={label}>
          {t(labelKey)}
        </label>
        <input
          id={id}
          value={values[name]}
          onChange={(e) => setField(name, e.target.value)}
          autoComplete={props.autoComplete}
          inputMode={props.inputMode}
          maxLength={props.maxLength}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : props.hintKey ? `${id}-hint` : undefined}
          disabled={busy}
          className={input}
        />
        {error ? (
          <p id={`${id}-error`} className="mt-1 text-sm text-red-600">
            {t(error)}
          </p>
        ) : (
          props.hintKey && (
            <p id={`${id}-hint`} className="mt-1 text-xs text-brand-500">
              {t(props.hintKey)}
            </p>
          )
        )}
      </div>
    );
  }

  return (
    <div
      className={
        fullscreen
          ? '@container fixed inset-0 z-[60] flex bg-brand-50'
          : '@container fixed inset-0 z-[60] flex items-center justify-center bg-brand-950/60 p-4 backdrop-blur-sm'
      }
      onClick={busy ? undefined : onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="buy-now-title"
        onClick={(e) => e.stopPropagation()}
        className={
          fullscreen
            ? 'relative flex h-full w-full flex-col bg-brand-50'
            : 'relative flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-brand-50 shadow-2xl ring-1 ring-brand-950/10'
        }
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-brand-200/80 px-5 py-4 @md:px-7">
          <div className="min-w-0">
            <h2 id="buy-now-title" className="font-display text-2xl text-brand-950">
              {t('buyNowTitle')}
            </h2>
            <p className="mt-1 truncate text-sm text-brand-600">
              {artwork.artist} — <span className="italic">{artwork.title}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label={t('commonCancel')}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-brand-200 bg-white text-brand-700 transition-colors hover:text-brand-950 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CloseIcon className="h-[18px] w-[18px]" />
          </button>
        </div>

        {transfer ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 @md:px-7">
              <p className="mb-4 text-base font-medium text-brand-900">{t('transferReservedTitle')}</p>
              <BankTransferDetails {...transfer.details} />
              <p className="mt-4 text-sm text-brand-600">{t('transferNextSteps')}</p>
            </div>
            <div
              className={`flex shrink-0 flex-wrap justify-end gap-2 border-t border-brand-200/80 bg-brand-100/50 px-5 @md:px-7 ${
                fullscreen ? 'pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3' : 'py-4'
              }`}
            >
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-lg border border-brand-300 bg-white px-5 py-3 text-base font-medium text-brand-800 hover:bg-brand-50"
              >
                {t('commonClose')}
              </button>
              <button
                type="button"
                onClick={() => navigate(orderDetailPath(user?.role, 'buyer', transfer.offerId))}
                className="cursor-pointer rounded-lg bg-brand-900 px-5 py-3 text-base font-medium text-brand-50 hover:bg-brand-800"
              >
                {t('transferGoToOrder')}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 @md:px-7">
              {methods.card && methods.bankTransfer && (
                <fieldset className="mb-7">
                  <legend className={label}>{t('buyNowMethodSection')}</legend>
                  <div className="mt-3 grid grid-cols-1 gap-3 @md:grid-cols-2">
                    {(['CARD', 'BANK_TRANSFER'] as const).map((m) => (
                      <label
                        key={m}
                        className={`flex cursor-pointer items-start gap-3 rounded-lg border bg-white px-4 py-3 ${
                          method === m ? 'border-brand-700 ring-2 ring-brand-200' : 'border-brand-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="buy-now-method"
                          value={m}
                          checked={method === m}
                          onChange={() => {
                            setMethod(m);
                            setSubmitError(null);
                          }}
                          disabled={busy}
                          className="mt-1"
                        />
                        <span>
                          <span className="block font-medium text-brand-950">
                            {t(m === 'CARD' ? 'buyNowMethodCard' : 'buyNowMethodTransfer')}
                          </span>
                          <span className="block text-sm text-brand-600">
                            {t(m === 'CARD' ? 'buyNowMethodCardHint' : 'buyNowMethodTransferHint')}
                          </span>
                          {totalFor(m) != null && (
                            <span className="mt-1 block text-sm font-semibold tabular-nums text-brand-900">
                              {money(totalFor(m)!)}
                            </span>
                          )}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}

              <p className={label}>{t('buyNowBuyerSection')}</p>
              <div className="mt-3 grid grid-cols-1 gap-4 @md:grid-cols-2">
                {field('name', 'buyNowName', {
                  autoComplete: 'given-name',
                  maxLength: 60,
                })}
                {field('surname', 'buyNowSurname', {
                  autoComplete: 'family-name',
                  maxLength: 60,
                })}
                {method === 'CARD' &&
                  field('identityNumber', 'buyNowIdentityNumber', {
                    inputMode: 'numeric',
                    maxLength: 11,
                    hintKey: 'buyNowIdentityNumberHint',
                  })}
                <div>
                  <label htmlFor="buy-now-phone" className={label}>
                    {t('buyNowPhone')}
                  </label>
                  <PhoneInput
                    id="buy-now-phone"
                    countryCode={values.phoneCountryCode}
                    number={values.phone}
                    onCountryCodeChange={(code) => {
                      // Re-fit the number to the new country's rules (e.g. +90: 10 digits, no leading 0).
                      setField('phoneCountryCode', code);
                      setField('phone', sanitizeNationalNumber(values.phone, code));
                    }}
                    onNumberChange={(digits) => setField('phone', digits)}
                    invalid={!!errors.phone}
                    disabled={busy}
                    describedBy={errors.phone ? 'buy-now-phone-error' : undefined}
                    className="mt-1"
                  />
                  {errors.phone && (
                    <p id="buy-now-phone-error" className="mt-1 text-sm text-red-600">
                      {t(errors.phone)}
                    </p>
                  )}
                </div>
              </div>

              <p className={`${label} mt-7`}>{t('buyNowAddressSection')}</p>
              {!!addresses?.length && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {addresses.map((a) => (
                    <AddressChip key={a.id} selected={addressId === a.id} disabled={busy} onClick={() => applyAddress(a)}>
                      <span className="font-medium">{a.title}</span> · {a.city}
                    </AddressChip>
                  ))}
                  <AddressChip selected={addressId === null} disabled={busy} onClick={typeNewAddress}>
                    {t('buyNowOtherAddress')}
                  </AddressChip>
                </div>
              )}
              <div className="mt-3 grid grid-cols-1 gap-4 @md:grid-cols-2">
                {field('address', 'buyNowAddress', {
                  autoComplete: 'street-address',
                  maxLength: 300,
                  wide: true,
                })}
                {field('city', 'buyNowCity', {
                  autoComplete: 'address-level2',
                  maxLength: 60,
                })}
                {field('zipCode', 'buyNowZipCode', {
                  autoComplete: 'postal-code',
                  maxLength: 10,
                })}
                {field('country', 'buyNowCountry', {
                  autoComplete: 'country-name',
                  maxLength: 60,
                })}
              </div>

              {!addressId && (
                <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-brand-800">
                  <input
                    type="checkbox"
                    checked={saveAddress}
                    onChange={(e) => setSaveAddress(e.target.checked)}
                    disabled={busy}
                    className="h-4 w-4 accent-brand-800"
                  />
                  {t('buyNowSaveAddress')}
                </label>
              )}

              <p className={`${label} mt-7`}>{t('invoiceSection')}</p>
              <InvoiceFields
                values={invoice}
                onChange={(next) => {
                  setInvoice(next);
                  setInvoiceErrors({});
                  setSubmitError(null);
                }}
                errors={invoiceErrors}
                disabled={busy}
              />

              <p className="mt-6 flex items-start gap-2.5 rounded-lg border border-brand-200 bg-white/60 px-4 py-3 text-sm text-brand-700">
                <InfoIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
                {t(method === 'CARD' ? 'buyNowSecureNotice' : 'buyNowTransferNotice')}
              </p>
            </div>

            <div
              className={`shrink-0 border-t border-brand-200/80 bg-brand-100/50 px-5 @md:px-7 ${
                fullscreen ? 'pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3' : 'py-4'
              }`}
            >
              {submitError && (
                <p role="alert" className="mb-3 text-sm font-medium text-red-700">
                  {t(submitError)}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                {priceLabel && (
                  <div className="text-sm text-brand-600">
                    <p>
                      {t('buyNowTotal')}{' '}
                      <span className="text-xl font-semibold tabular-nums text-brand-950">{priceLabel}</span>
                    </p>
                    {cardFee > 0 && artwork.priceAmount != null && (
                      <p className="mt-0.5 text-xs tabular-nums">
                        {t('buyNowFeeBreakdown', { price: money(artwork.priceAmount), fee: money(cardFee) })}
                      </p>
                    )}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={busy}
                  className="grow cursor-pointer rounded-lg bg-brand-900 px-6 py-3 text-base font-medium text-brand-50 shadow-sm transition-colors hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50 @sm:grow-0"
                >
                  {busy
                    ? t(method === 'CARD' ? 'buyNowRedirecting' : 'buyNowReserving')
                    : t(method === 'CARD' ? 'buyNowSubmit' : 'buyNowSubmitTransfer')}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function AddressChip({
  selected,
  disabled,
  onClick,
  children,
}: {
  selected: boolean;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={`cursor-pointer rounded-lg border bg-white px-3 py-2 text-sm text-brand-900 disabled:cursor-not-allowed disabled:opacity-50 ${
        selected ? 'border-brand-700 ring-2 ring-brand-200' : 'border-brand-300'
      }`}
    >
      {children}
    </button>
  );
}
