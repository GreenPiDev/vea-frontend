import { describe, expect, it } from 'vitest';
import {
  isAwaitingTransfer,
  payoutStage,
  canConfirmDelivery,
  canRefund,
  canShip,
  formatAddress,
  orderStage,
  orderStageKey,
} from './orderDisplay';
import type { OfferStatus } from './api/domains/offers';

const o = (status: OfferStatus, refunded = false) => ({ status, refunded });

describe('orderStage', () => {
  it.each([
    ['PAYMENT_HELD', 'toShip'],
    ['SHIPPED', 'shipped'],
    ['DELIVERED', 'delivered'],
    ['RELEASED', 'delivered'],
    ['CANCELLED', 'cancelled'],
  ] as const)('%s → %s', (status, stage) => {
    expect(orderStage(o(status))).toBe(stage);
  });

  it('a refunded order reads as refunded whatever its status', () => {
    expect(orderStage(o('CANCELLED', true))).toBe('refunded');
  });
});

describe('orderStageKey', () => {
  it('words "to ship" for each side', () => {
    expect(orderStageKey('toShip', 'buyer')).toBe('orderStagePreparing');
    expect(orderStageKey('toShip', 'seller')).toBe('orderStageToShip');
    expect(orderStageKey('shipped', 'buyer')).toBe('orderStageShipped');
  });
});

describe('actions', () => {
  it('ship/correct until delivery, refund only before shipping, confirm only while shipped', () => {
    expect([canShip(o('PAYMENT_HELD')), canShip(o('SHIPPED')), canShip(o('RELEASED'))]).toEqual([true, true, false]);
    expect([canRefund(o('PAYMENT_HELD')), canRefund(o('SHIPPED'))]).toEqual([true, false]);
    expect([canConfirmDelivery(o('PAYMENT_HELD')), canConfirmDelivery(o('SHIPPED'))]).toEqual([false, true]);
  });

  it('nothing on a refunded order', () => {
    const refunded = o('CANCELLED', true);
    expect([canShip(refunded), canRefund(refunded), canConfirmDelivery(refunded)]).toEqual([false, false, false]);
  });
});

describe('bank transfer', () => {
  it('an ACCEPTED order is a transfer still to arrive', () => {
    expect(orderStage(o('ACCEPTED'))).toBe('awaitingPayment');
    expect(orderStageKey('awaitingPayment', 'buyer')).toBe('orderStageAwaitingTransfer');
    expect(isAwaitingTransfer({ ...o('ACCEPTED'), paymentMethod: 'BANK_TRANSFER' })).toBe(true);
    expect(isAwaitingTransfer({ ...o('PAYMENT_HELD'), paymentMethod: 'BANK_TRANSFER' })).toBe(false);
  });

  it('nothing to ship, refund or confirm before the money arrives', () => {
    const awaiting = o('ACCEPTED');
    expect([canShip(awaiting), canRefund(awaiting), canConfirmDelivery(awaiting)]).toEqual([false, false, false]);
  });
});

describe('payoutStage', () => {
  it('is due once the order completes, paid once recorded', () => {
    expect(payoutStage({ status: 'SHIPPED', refunded: false, payout: null })).toBe('notYet');
    expect(payoutStage({ status: 'RELEASED', refunded: false, payout: null })).toBe('due');
    expect(payoutStage({ status: 'RELEASED', refunded: false, payout: { paidAt: 'x' } })).toBe('paid');
  });
});

describe('formatAddress', () => {
  it('lays the address out for a label, skipping empty parts', () => {
    expect(
      formatAddress({
        contactName: 'Ada Yılmaz',
        phone: '+905551112233',
        address: 'Moda Cad. No:1',
        city: 'İstanbul',
        country: 'Türkiye',
        zipCode: '34710',
      }),
    ).toBe('Ada Yılmaz\nModa Cad. No:1\n34710 İstanbul\nTürkiye');
    expect(
      formatAddress({ contactName: 'A', phone: '', address: 'B', city: 'C', country: 'D' }),
    ).toBe('A\nB\nC\nD');
  });
});
