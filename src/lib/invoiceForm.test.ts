import { describe, expect, it } from 'vitest';
import { EMPTY_INVOICE_FORM, toInvoicePayload, validateInvoiceForm } from './invoiceForm';

const delivery = { address: 'Moda Cad. No:1', city: 'İstanbul', country: 'Türkiye', zipCode: '34710' };
const company = {
  ...EMPTY_INVOICE_FORM,
  type: 'CORPORATE' as const,
  title: 'Ada Sanat A.Ş.',
  taxOffice: 'Kadıköy',
  taxNumber: '1234567890',
};

describe('invoice form', () => {
  it('asks nothing of an individual invoiced at the delivery address, and sends nothing', () => {
    expect(validateInvoiceForm(EMPTY_INVOICE_FORM)).toEqual({});
    expect(toInvoicePayload(EMPTY_INVOICE_FORM, delivery)).toBeUndefined();
  });

  it('invoices a company at the delivery address', () => {
    expect(validateInvoiceForm(company)).toEqual({});
    expect(toInvoicePayload(company, delivery)).toEqual({
      type: 'CORPORATE',
      title: 'Ada Sanat A.Ş.',
      taxOffice: 'Kadıköy',
      taxNumber: '1234567890',
      ...delivery,
    });
  });

  it('wants the tax details of a company', () => {
    expect(Object.keys(validateInvoiceForm({ ...company, taxOffice: ' ', taxNumber: '123' }))).toEqual([
      'taxOffice',
      'taxNumber',
    ]);
  });

  it('wants a full address when it differs, and drops tax fields left over from "company"', () => {
    const other = { ...company, type: 'INDIVIDUAL' as const, sameAsDelivery: false };
    expect(Object.keys(validateInvoiceForm(other))).toEqual(['address', 'city']);
    const payload = toInvoicePayload({ ...other, address: 'Levent 2', city: 'Ankara' }, delivery);
    expect(payload).toMatchObject({ type: 'INDIVIDUAL', address: 'Levent 2', city: 'Ankara' });
    expect(payload).not.toHaveProperty('taxNumber');
  });
});
