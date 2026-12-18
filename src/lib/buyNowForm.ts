import type { BuyNowPayload, PaymentMethod } from './api/domains/checkout';
import type { ApiAddress } from './api/domains/account';
import type { ApiUser } from './api/domains/auth';
import { DEFAULT_COUNTRY_CODE, nationalNumberError, splitE164, toE164 } from './phone';

// The "Hemen Al" buyer form's pure logic: field rules mirror vea-api's
// BuyNowDto (so a 400 is rare); the phone is a country code + digits (lib/phone.ts).

export interface BuyNowFormValues {
  name: string;
  surname: string;
  identityNumber: string;
  /** "+90" by default, editable. */
  phoneCountryCode: string;
  /** National number, digits only ("5465566110") — PhoneInput keeps it that way. */
  phone: string;
  address: string;
  city: string;
  country: string;
  zipCode: string;
}

export type BuyNowField = keyof BuyNowFormValues;

export const EMPTY_BUY_NOW_FORM: BuyNowFormValues = {
  name: '',
  surname: '',
  identityNumber: '',
  phoneCountryCode: DEFAULT_COUNTRY_CODE,
  phone: '',
  address: '',
  city: '',
  country: 'Türkiye',
  zipCode: '',
};

const phoneFields = (phone: string | null) => {
  const split = splitE164(phone);
  return split && { phoneCountryCode: split.countryCode, phone: split.digits };
};

/** The buyer's own details from their account, so they aren't typed again. */
export function fillFromUser(
  values: BuyNowFormValues,
  user: Pick<ApiUser, 'firstName' | 'lastName' | 'phone'> | undefined,
): BuyNowFormValues {
  if (!user) return values;
  return {
    ...values,
    name: user.firstName ?? values.name,
    surname: user.lastName ?? values.surname,
    ...phoneFields(user.phone),
  };
}

/** A saved address, with its recipient. */
export function fillFromAddress(values: BuyNowFormValues, from: ApiAddress): BuyNowFormValues {
  return {
    ...values,
    name: from.name,
    surname: from.surname,
    ...phoneFields(from.phone),
    address: from.address,
    city: from.city,
    country: from.country,
    zipCode: from.zipCode ?? '',
  };
}

const LIMITS: Partial<Record<BuyNowField, [number, number]>> = {
  name: [1, 60],
  surname: [1, 60],
  address: [5, 300],
  city: [1, 60],
  country: [1, 60],
};

/** i18n error key per invalid field; empty object = valid. The identity number is only asked for card payments (iyzico). */
export function validateBuyNowForm(
  values: BuyNowFormValues,
  method: PaymentMethod = 'CARD',
): Partial<Record<BuyNowField, string>> {
  const errors: Partial<Record<BuyNowField, string>> = {};
  for (const [field, [min, max]] of Object.entries(LIMITS) as [BuyNowField, [number, number]][]) {
    const length = values[field].trim().length;
    if (length === 0) errors[field] = 'buyNowErrorRequired';
    else if (length < min || length > max) errors[field] = 'buyNowErrorLength';
  }
  if (method === 'CARD' && !/^\d{11}$/.test(values.identityNumber.trim())) {
    errors.identityNumber = 'buyNowErrorIdentityNumber';
  }
  const phoneError = nationalNumberError(values.phone, values.phoneCountryCode);
  if (phoneError) errors.phone = phoneError;
  const zip = values.zipCode.trim();
  if (zip && !/^[A-Za-z0-9 -]{3,10}$/.test(zip)) errors.zipCode = 'buyNowErrorZipCode';
  return errors;
}

/** Trimmed request body. Call only after validateBuyNowForm passed. */
export function toBuyNowPayload(
  values: BuyNowFormValues,
  locale: 'tr' | 'en',
  method: PaymentMethod = 'CARD',
): BuyNowPayload {
  const zip = values.zipCode.trim();
  return {
    name: values.name.trim(),
    surname: values.surname.trim(),
    paymentMethod: method,
    // Card only — a bank transfer never sends it anywhere.
    ...(method === 'CARD' && { identityNumber: values.identityNumber.trim() }),
    phone: toE164(values.phoneCountryCode, values.phone),
    address: values.address.trim(),
    city: values.city.trim(),
    country: values.country.trim(),
    ...(zip && { zipCode: zip }),
    locale,
  };
}

/** Message key for a failed start, by HTTP status (see vea-api CheckoutService.startBuyNow). */
export function buyNowErrorKey(status: number | undefined): string {
  switch (status) {
    case 409:
      return 'buyNowErrorConflict';
    case 400:
      return 'buyNowErrorInvalid';
    case 503:
      return 'buyNowErrorUnavailable';
    case 502:
      return 'buyNowErrorProvider';
    default:
      return 'buyNowErrorGeneric';
  }
}
