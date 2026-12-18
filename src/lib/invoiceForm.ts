import type { InvoiceInfo } from './api/domains/checkout';

// The invoice part of the "Hemen Al" form; rules mirror vea-api's InvoiceDto.

export interface InvoiceFormValues {
  type: InvoiceInfo['type'];
  sameAsDelivery: boolean;
  /** Company title; for an individual at another address, the name on the invoice. */
  title: string;
  taxOffice: string;
  taxNumber: string;
  address: string;
  city: string;
  country: string;
  zipCode: string;
}

export type InvoiceField = Exclude<keyof InvoiceFormValues, 'type' | 'sameAsDelivery'>;

export const EMPTY_INVOICE_FORM: InvoiceFormValues = {
  type: 'INDIVIDUAL',
  sameAsDelivery: true,
  title: '',
  taxOffice: '',
  taxNumber: '',
  address: '',
  city: '',
  country: 'Türkiye',
  zipCode: '',
};

/** Which fields the current choices ask for, in display order. */
export function invoiceFields({ type, sameAsDelivery }: InvoiceFormValues): InvoiceField[] {
  return [
    ...(type === 'CORPORATE' ? (['title', 'taxOffice', 'taxNumber'] as const) : []),
    ...(type === 'INDIVIDUAL' && !sameAsDelivery ? (['title'] as const) : []),
    ...(sameAsDelivery ? [] : (['address', 'city', 'zipCode', 'country'] as const)),
  ];
}

export function validateInvoiceForm(values: InvoiceFormValues): Partial<Record<InvoiceField, string>> {
  const errors: Partial<Record<InvoiceField, string>> = {};
  for (const field of invoiceFields(values)) {
    const value = values[field].trim();
    if (field === 'zipCode') {
      if (value && !/^[A-Za-z0-9 -]{3,10}$/.test(value)) errors.zipCode = 'buyNowErrorZipCode';
    } else if (!value) {
      errors[field] = 'buyNowErrorRequired';
    } else if (field === 'taxNumber' && !/^\d{10,11}$/.test(value)) {
      errors.taxNumber = 'invoiceErrorTaxNumber';
    } else if (field === 'address' && value.length < 5) {
      errors.address = 'buyNowErrorLength';
    }
  }
  return errors;
}

/** Undefined when there's nothing to add to the buyer and delivery details. Call only after validation passed. */
export function toInvoicePayload(
  values: InvoiceFormValues,
  delivery: { address: string; city: string; country: string; zipCode?: string },
): InvoiceInfo | undefined {
  const { type, sameAsDelivery } = values;
  if (type === 'INDIVIDUAL' && sameAsDelivery) return undefined;
  const from = sameAsDelivery ? delivery : values;
  const zip = from.zipCode?.trim();
  return {
    type,
    title: values.title.trim(),
    ...(type === 'CORPORATE' && { taxOffice: values.taxOffice.trim(), taxNumber: values.taxNumber.trim() }),
    address: from.address.trim(),
    city: from.city.trim(),
    country: from.country.trim(),
    ...(zip && { zipCode: zip }),
  };
}
