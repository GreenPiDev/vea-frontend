import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import i18n from '../../../lib/i18n';
import RevenueBreakdown from './RevenueBreakdown';
import type { RevenueSplit } from '../../../lib/api/domains/revenue';

// 100.000 TL by card at the default rates (vea-api revenue-split.spec.ts).
const card: RevenueSplit = {
  method: 'CARD',
  currency: 'TRY',
  price: 10_000_000,
  buyerFee: 219_215,
  total: 10_219_215,
  providerFee: 438_429,
  poolFee: 219_214,
  artistShare: 8_000_000,
  pool: 2_000_000,
  netPool: 1_780_786,
  agoraShare: 1_513_668,
  greenPiShare: 267_118,
  greenPiTax: 66_780,
  greenPiNet: 200_338,
};

const transfer: RevenueSplit = {
  ...card,
  method: 'BANK_TRANSFER',
  buyerFee: 0,
  total: 10_000_000,
  providerFee: 0,
  poolFee: 0,
  netPool: 2_000_000,
  agoraShare: 1_700_000,
  greenPiShare: 300_000,
  greenPiTax: 75_000,
  greenPiNet: 225_000,
};

const money = (minor: number) =>
  new Intl.NumberFormat(i18n.language === 'en' ? 'en-US' : 'tr-TR', { style: 'currency', currency: 'TRY' }).format(
    minor / 100,
  );

describe('RevenueBreakdown', () => {
  it('card: shows the buyer fee, the provider fee and every share', () => {
    render(<RevenueBreakdown split={card} />);
    expect(screen.getByText(i18n.t('revenueBuyerFee'))).toBeTruthy();
    expect(screen.getByText(i18n.t('revenueProviderFee'))).toBeTruthy();
    for (const amount of [card.total, card.artistShare, card.agoraShare, card.greenPiNet]) {
      expect(screen.getAllByText(money(amount)).length).toBeGreaterThan(0);
    }
    // Deductions are written as such.
    expect(screen.getByText(`−${money(card.greenPiTax)}`)).toBeTruthy();
  });

  it('bank transfer: no fee rows at all', () => {
    render(<RevenueBreakdown split={transfer} />);
    expect(screen.queryByText(i18n.t('revenueBuyerFee'))).toBeNull();
    expect(screen.queryByText(i18n.t('revenueProviderFee'))).toBeNull();
    expect(screen.getAllByText(money(transfer.agoraShare)).length).toBe(1);
  });

  it('labels each share with the rate it was sold at', () => {
    render(
      <RevenueBreakdown
        split={card}
        rates={{ artistShareBps: 8000, cardFeeBps: 429, agoraShareBps: 8500, greenPiTaxBps: 2500 }}
      />,
    );
    expect(screen.getByText((text) => text.startsWith(i18n.t('revenueArtistShare')) && text.includes('80'))).toBeTruthy();
  });
});
