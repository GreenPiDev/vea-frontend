// Revenue sharing — "Gelir Dağılımı" (mirrors vea-api's src/revenue/). Gallery
// admins only: the rates (artist share, card fee, buyer's share of it, Agora /
// Green Pi split, Green Pi's notional tax), a calculator, and what completed
// sales brought each party. All amounts are minor units, rates basis points.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { put } from '../client';
import { useApiGet } from '../factory';
import { Paths } from '../paths';
import type { OfferStatus } from './offers';

export interface RevenueRates {
  /** 8000 = 80 %. */
  artistShareBps: number;
  cardFeeBps: number;
  /** Minor units per currency, e.g. { TRY: 25 }. */
  cardFixedFees: Record<string, number>;
  buyerFeeShareBps: number;
  agoraShareBps: number;
  greenPiTaxBps: number;
}

/** One sale's money, every part in minor units (vea-api RevenueSplit). */
export interface RevenueSplit {
  method: 'CARD' | 'BANK_TRANSFER';
  currency: string;
  price: number;
  buyerFee: number;
  total: number;
  providerFee: number;
  poolFee: number;
  artistShare: number;
  pool: number;
  netPool: number;
  agoraShare: number;
  greenPiShare: number;
  greenPiTax: number;
  greenPiNet: number;
}

/** The rates a sale was made at (stored with the order). Amounts as strings of minor units. */
export interface RevenueSnapshotRates {
  artistShareBps: number;
  cardFeeBps: number;
  cardFixedFee: string;
  buyerFeeShareBps: number;
  agoraShareBps: number;
  greenPiTaxBps: number;
}

export interface RevenueSettings {
  rates: RevenueRates;
  defaults: RevenueRates;
  /** Null until a set has been saved (the defaults apply). */
  updatedAt: string | null;
  history: {
    id: string;
    createdAt: string;
    createdBy: { email: string; name: string | null } | null;
    rates: RevenueRates;
  }[];
}

export interface RevenueReportRow {
  id: string;
  status: OfferStatus;
  currency: string;
  amount: number;
  paymentMethod: 'CARD' | 'BANK_TRANSFER';
  paidAt: string;
  artistPaidAt: string | null;
  artwork: { id: string; title: string; artistName: string };
  /** Null on orders from before revenue sharing. */
  split: RevenueSplit | null;
  rates: RevenueSnapshotRates | null;
}

export type RevenueTotals = { currency: string; count: number } & Omit<RevenueSplit, 'method' | 'currency'>;

export interface RevenueReport {
  rows: RevenueReportRow[];
  /** Per currency — amounts in different currencies are never added up. */
  totals: RevenueTotals[];
  /** Paid orders without a stored split (sold before revenue sharing). */
  withoutSplit: number;
}

export interface RevenuePreview {
  card: RevenueSplit | null;
  bankTransfer: RevenueSplit | null;
}

const SETTINGS_PATH = `${Paths.Revenue}/settings`;

export function useRevenueSettings() {
  return useApiGet<RevenueSettings>(SETTINGS_PATH, [Paths.Revenue, 'settings']);
}

export function useSaveRevenueSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (rates: RevenueRates) => put<RevenueSettings>({ path: SETTINGS_PATH, payload: rates }),
    onSuccess: (settings) => {
      queryClient.setQueryData([Paths.Revenue, 'settings'], settings);
      // The calculator follows the new rates.
      void queryClient.invalidateQueries({ queryKey: [Paths.Revenue, 'preview'] });
    },
    meta: { successKey: 'toastRevenueSaved', errorKey: 'toastRevenueError' },
  });
}

/** A worked example at today's rates; `amount` in minor units (null = nothing to compute). */
export function useRevenuePreview(amount: number | null, currency: string) {
  return useApiGet<RevenuePreview>(
    `${Paths.Revenue}/preview?amount=${amount ?? 0}&currency=${currency}`,
    [Paths.Revenue, 'preview', amount, currency],
    { enabled: amount !== null && amount > 0, placeholderData: (previous) => previous },
  );
}

/**
 * Keyed under [Paths.Orders] on purpose: every order change (purchase,
 * transfer confirmed, refund, artist paid — mutations and realtime
 * notifications alike) already invalidates that prefix, so the report
 * follows without a second list of triggers.
 */
export function useRevenueReport() {
  return useApiGet<RevenueReport>(`${Paths.Revenue}/report`, [Paths.Orders, 'revenue-report']);
}
