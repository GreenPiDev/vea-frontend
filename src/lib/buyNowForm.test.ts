import { describe, expect, it } from 'vitest';
import {
  EMPTY_BUY_NOW_FORM,
  buyNowErrorKey,
  toBuyNowPayload,
  validateBuyNowForm,
  type BuyNowFormValues,
} from './buyNowForm';

const valid: BuyNowFormValues = {
  name: ' Ada ',
  surname: 'Yılmaz',
  identityNumber: '74300864791',
  phoneCountryCode: '+90',
  phone: '5551112233',
  address: 'Moda Cad. No:1 Kadıköy',
  city: 'İstanbul',
  country: 'Türkiye',
  zipCode: '',
};

describe('validateBuyNowForm', () => {
  it('accepts a complete form', () => {
    expect(validateBuyNowForm(valid)).toEqual({});
  });

  it('starts with +90 and requires every field but the postal code', () => {
    expect(EMPTY_BUY_NOW_FORM.phoneCountryCode).toBe('+90');
    const errors = validateBuyNowForm({ ...EMPTY_BUY_NOW_FORM, country: '' });
    expect(Object.keys(errors).sort()).toEqual(
      ['address', 'city', 'country', 'identityNumber', 'name', 'phone', 'surname'].sort(),
    );
  });

  it('wants an 11-digit identity number', () => {
    expect(validateBuyNowForm({ ...valid, identityNumber: '1234567890' }).identityNumber).toBe(
      'buyNowErrorIdentityNumber',
    );
    expect(validateBuyNowForm({ ...valid, identityNumber: '7430086479a' }).identityNumber).toBe(
      'buyNowErrorIdentityNumber',
    );
  });

  it('rejects a too-short address and a malformed postal code', () => {
    const errors = validateBuyNowForm({ ...valid, address: 'abc', zipCode: '!!' });
    expect(errors.address).toBe('buyNowErrorLength');
    expect(errors.zipCode).toBe('buyNowErrorZipCode');
  });
});

describe('phone', () => {
  it('wants a complete Turkish mobile number for +90', () => {
    expect(validateBuyNowForm({ ...valid, phone: '555111223' }).phone).toBe('phoneErrorTurkishMobile');
  });

  it('takes another country code with its own number', () => {
    expect(validateBuyNowForm({ ...valid, phoneCountryCode: '+44', phone: '7700900123' }).phone).toBeUndefined();
    expect(toBuyNowPayload({ ...valid, phoneCountryCode: '+44', phone: '7700900123' }, 'en').phone).toBe(
      '+447700900123',
    );
  });

  it('flags an empty country code', () => {
    expect(validateBuyNowForm({ ...valid, phoneCountryCode: '+' }).phone).toBe('phoneErrorCountryCode');
  });
});

describe('toBuyNowPayload', () => {
  it('trims, sends the phone as +90… and drops an empty postal code', () => {
    expect(toBuyNowPayload(valid, 'tr')).toEqual({
      name: 'Ada',
      surname: 'Yılmaz',
      paymentMethod: 'CARD',
      identityNumber: '74300864791',
      phone: '+905551112233',
      address: 'Moda Cad. No:1 Kadıköy',
      city: 'İstanbul',
      country: 'Türkiye',
      locale: 'tr',
    });
  });

  it('keeps a postal code when given', () => {
    expect(toBuyNowPayload({ ...valid, zipCode: ' 34710 ' }, 'en').zipCode).toBe('34710');
  });
});

describe('bank transfer', () => {
  it('does not ask for the identity number', () => {
    expect(validateBuyNowForm({ ...valid, identityNumber: '' }, 'BANK_TRANSFER')).toEqual({});
    expect(validateBuyNowForm({ ...valid, identityNumber: '' }, 'CARD').identityNumber).toBe(
      'buyNowErrorIdentityNumber',
    );
  });

  it('never sends it', () => {
    const payload = toBuyNowPayload(valid, 'tr', 'BANK_TRANSFER');
    expect(payload.paymentMethod).toBe('BANK_TRANSFER');
    expect(payload).not.toHaveProperty('identityNumber');
  });
});

describe('buyNowErrorKey', () => {
  it('maps the backend statuses to their own messages', () => {
    expect(buyNowErrorKey(409)).toBe('buyNowErrorConflict');
    expect(buyNowErrorKey(400)).toBe('buyNowErrorInvalid');
    expect(buyNowErrorKey(503)).toBe('buyNowErrorUnavailable');
    expect(buyNowErrorKey(502)).toBe('buyNowErrorProvider');
    expect(buyNowErrorKey(undefined)).toBe('buyNowErrorGeneric');
  });
});
