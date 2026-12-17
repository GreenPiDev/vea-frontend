import { describe, expect, it } from 'vitest';
import { canManageOffer, pickCurrentOffer, type ApiOffer } from './offers';
import { offerStatusKey } from '../../../components/panel/offerDisplay';

const offer = (over: Partial<ApiOffer>): ApiOffer => ({
  id: 'o1',
  artworkId: 'a1',
  buyerId: 'b1',
  amount: 1000,
  currency: 'TRY',
  status: 'PENDING',
  artistDecision: null,
  commissionAmount: null,
  commissionTaxAmount: null,
  createdAt: '2026-12-15T10:00:00.000Z',
  respondedAt: null,
  ...over,
});

describe('pickCurrentOffer', () => {
  it('returns null without offers or artwork id', () => {
    expect(pickCurrentOffer(undefined, 'a1')).toBeNull();
    expect(pickCurrentOffer([offer({})], undefined)).toBeNull();
  });

  it('ignores other artworks and cancelled (superseded) offers', () => {
    const offers = [
      offer({ id: 'old', status: 'CANCELLED', supersededAt: '2026-12-15T11:00:00.000Z' }),
      offer({ id: 'other', artworkId: 'a2' }),
    ];
    expect(pickCurrentOffer(offers, 'a1')).toBeNull();
  });

  it('ignores direct purchases (BUY_NOW) — they are not bids', () => {
    const offers = [
      offer({ id: 'bid', createdAt: '2026-12-15T10:00:00.000Z' }),
      offer({ id: 'buy', kind: 'BUY_NOW', status: 'ACCEPTED', createdAt: '2026-12-16T10:00:00.000Z' }),
    ];
    expect(pickCurrentOffer(offers, 'a1')?.id).toBe('bid');
  });

  it('picks the newest live offer', () => {
    const offers = [
      offer({ id: 'old', status: 'CANCELLED', createdAt: '2026-12-15T09:00:00.000Z' }),
      offer({ id: 'mid', createdAt: '2026-12-15T10:00:00.000Z' }),
      offer({ id: 'new', createdAt: '2026-12-15T12:00:00.000Z' }),
    ];
    expect(pickCurrentOffer(offers, 'a1')?.id).toBe('new');
  });
});

describe('offerStatusKey', () => {
  it('labels a replaced offer as updated by the buyer, a plain cancel as cancelled', () => {
    expect(offerStatusKey({ status: 'CANCELLED', supersededAt: '2026-12-15T11:00:00.000Z' })).toBe('offerStatusSuperseded');
    expect(offerStatusKey({ status: 'CANCELLED', supersededAt: null })).toBe('offerStatusCancelled');
    expect(offerStatusKey({ status: 'PENDING' })).toBe('offerStatusPending');
  });
});

describe('offerStatusKey for direct purchases', () => {
  it('uses purchase wording where a purchase is not a bid', () => {
    expect(offerStatusKey(offer({ kind: 'BUY_NOW', status: 'ACCEPTED' }))).toBe('offerStatusBuyNowAwaitingPayment');
    expect(offerStatusKey(offer({ kind: 'BUY_NOW', status: 'PAYMENT_HELD' }))).toBe('offerStatusBuyNowPaid');
    expect(offerStatusKey(offer({ kind: 'BUY_NOW', status: 'CANCELLED' }))).toBe('offerStatusBuyNowNotCompleted');
    expect(offerStatusKey(offer({ kind: 'BUY_NOW', status: 'DELIVERED' }))).toBe('offerStatusDelivered');
  });

  it('leaves bids unchanged', () => {
    expect(offerStatusKey(offer({ kind: 'OFFER', status: 'ACCEPTED' }))).toBe('offerStatusAccepted');
  });
});

describe('canManageOffer', () => {
  it('allows an undecided pending offer', () => {
    expect(canManageOffer(offer({}))).toBe(true);
  });

  it.each(['APPROVED', 'REJECTED'] as const)('refuses once the artist decided (%s)', (artistDecision) => {
    expect(canManageOffer(offer({ artistDecision }))).toBe(false);
  });

  it.each(['ACCEPTED', 'PAYMENT_HELD', 'DELIVERED', 'RELEASED', 'REJECTED', 'CANCELLED'] as const)(
    'refuses a %s offer',
    (status) => {
      expect(canManageOffer(offer({ status }))).toBe(false);
    },
  );
});
