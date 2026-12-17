import { describe, expect, it } from 'vitest';
import { paymentResultPhase } from './paymentResult';

const base = {
  offerId: 'o1',
  authLoading: false,
  isAuthenticated: true,
  offerLoading: false,
  offerError: false,
  status: undefined,
  timedOut: false,
} as const;

describe('paymentResultPhase', () => {
  it('no offer id (unknown token) → unknown', () => {
    expect(paymentResultPhase({ ...base, offerId: null })).toBe('unknown');
  });

  it('asks to sign in when this browser has no session', () => {
    expect(paymentResultPhase({ ...base, isAuthenticated: false })).toBe('login');
  });

  it('waits for auth and the offer', () => {
    expect(paymentResultPhase({ ...base, authLoading: true })).toBe('loading');
    expect(paymentResultPhase({ ...base, offerLoading: true })).toBe('loading');
  });

  it('an offer that is not theirs / missing → unknown', () => {
    expect(paymentResultPhase({ ...base, offerError: true })).toBe('unknown');
  });

  it.each(['PAYMENT_HELD', 'SHIPPED', 'DELIVERED', 'RELEASED'] as const)('%s → success', (status) => {
    expect(paymentResultPhase({ ...base, status })).toBe('success');
  });

  it('ACCEPTED → pending, then slow after the polling window', () => {
    expect(paymentResultPhase({ ...base, status: 'ACCEPTED' })).toBe('pending');
    expect(paymentResultPhase({ ...base, status: 'ACCEPTED', timedOut: true })).toBe('slow');
  });

  it('CANCELLED → failed', () => {
    expect(paymentResultPhase({ ...base, status: 'CANCELLED' })).toBe('failed');
  });
});
