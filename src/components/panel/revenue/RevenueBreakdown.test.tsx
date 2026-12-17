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
  it('card: shows who got the money, with the provider fee split in two', () => {
    render(<RevenueBreakdown split={card} />);
    expect(screen.getByText(i18n.t('revenueProviderFee'))).toBeTruthy();
    expect(screen.getByText(i18n.t('revenueBuyerFeePart'))).toBeTruthy();
    expect(screen.getByText(i18n.t('revenuePoolFee'))).toBeTruthy();
    for (const amount of [card.total, card.artistShare, card.agoraShare, card.greenPiShare, card.providerFee]) {
      expect(screen.getByText(money(amount))).toBeTruthy();
    }
    expect(screen.getByText(money(card.buyerFee))).toBeTruthy();
    expect(screen.getByText(money(card.poolFee))).toBeTruthy();
    // Green Pi's tax estimate and the in-between pool figures aren't shown.
    for (const amount of [card.greenPiTax, card.greenPiNet, card.pool, card.netPool]) {
      expect(screen.queryByText(money(amount))).toBeNull();
    }
  });

  it('bank transfer: no fee rows and no price note', () => {
    render(<RevenueBreakdown split={transfer} />);
    expect(screen.queryByText(i18n.t('revenueProviderFee'))).toBeNull();
    expect(screen.queryByText(i18n.t('revenueBuyerFeePart'))).toBeNull();
    expect(screen.queryByText(i18n.t('revenuePoolFee'))).toBeNull();
    expect(screen.getByText(money(transfer.agoraShare))).toBeTruthy();
  });

  it('labels the artist share with the rate it was sold at', () => {
    render(<RevenueBreakdown split={card} rates={{ artistShareBps: 8000, cardFeeBps: 429 }} />);
    expect(screen.getByText((text) => text.startsWith(i18n.t('revenueArtistShare')) && text.includes('80'))).toBeTruthy();
  });
});
