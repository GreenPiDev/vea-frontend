// Direct purchase ("Hemen Al") — mirrors vea-api's src/checkout/. The buyer
// pays on iyzico's hosted page (card data never touches vea); the backend
// reserves the artwork as a BUY_NOW offer, then confirms the payment
// server-side when iyzico sends the browser back to /payment/result.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Paths } from '../paths';
import { post } from '../client';
import { useApiGet } from '../factory';

export type BuyNowUnavailableReason = 'PAYMENTS_DISABLED' | 'NOT_FOR_SALE' | 'SOLD' | 'RESERVED';

export type PaymentMethod = 'CARD' | 'BANK_TRANSFER';

export interface BuyNowAvailability {
  available: boolean;
  reason?: BuyNowUnavailableReason;
  /** Which ways to pay are open: card (iyzico) and/or bank transfer (the gallery has an account in the artwork's currency). */
  methods: { card: boolean; bankTransfer: boolean };
  /** What the buyer pays by each method, minor units. Card adds the buyer's share of the card fee; a transfer is the plain price. */
  quote?: {
    card: { buyerFee: number; total: number } | null;
    bankTransfer: { total: number };
  };
}

/** Who the invoice is for (vea-api's InvoiceDto; kept on the order). */
export interface InvoiceInfo {
  type: 'INDIVIDUAL' | 'CORPORATE';
  /** Full name, or the company's registered title. */
  title: string;
  /** Company only. */
  taxOffice?: string;
  taxNumber?: string;
  address: string;
  city: string;
  country: string;
  zipCode?: string;
}

/** Mirrors vea-api's BuyNowDto. Price/currency/seller are never sent — the backend takes them from the artwork. */
export interface BuyNowPayload {
  name: string;
  surname: string;
  paymentMethod: PaymentMethod;
  /** T.C. kimlik no — card only (iyzico requires it); vea-api passes it through and never stores it. */
  identityNumber?: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  zipCode?: string;
  /** Left out = an individual invoice to the buyer at the delivery address. */
  invoice?: InvoiceInfo;
  /** Language of iyzico's payment page. */
  locale: 'tr' | 'en';
}

/** Where to send a bank transfer, how much, with which code, by when. */
export interface BankTransferInstructions {
  bankName: string;
  accountHolder: string;
  iban: string;
  /** Minor units. */
  amount: number;
  currency: string;
  /** Goes in the transfer's description. */
  reference: string;
  deadline: string;
}

export type BuyNowStarted =
  /** Card: iyzico's hosted payment page — the browser goes there next. */
  | { offerId: string; method: 'CARD'; paymentPageUrl: string }
  /** Bank transfer: the artwork is held for the buyer until the deadline. */
  | { offerId: string; method: 'BANK_TRANSFER'; bankTransfer: BankTransferInstructions };

const buyNowPath = (artworkId: string) => `/artworks/${artworkId}/buy-now`;

/** Whether "Hemen Al" should show (public). Short staleTime: a reservation can start or end any minute. */
export function useBuyNowAvailability(artworkId: string | undefined, enabled: boolean) {
  return useApiGet<BuyNowAvailability>(buyNowPath(artworkId ?? ''), ['buy-now', artworkId], {
    enabled: enabled && !!artworkId,
    staleTime: 10_000,
    retry: false,
  });
}

// Errors are shown inline in the form (status-specific copy), not as a toast;
// success needs no toast either — the page navigates to iyzico right away.
export function useStartBuyNow() {
  return useMutation({
    mutationFn: ({ artworkId, payload }: { artworkId: string; payload: BuyNowPayload }) =>
      post<BuyNowStarted>({ path: buyNowPath(artworkId), payload }),
    meta: { silentToast: true },
  });
}

// Bank transfer: a gallery admin saw the money arrive / the buyer or a gallery
// admin drops a transfer that isn't coming. Both refresh every order list.
function useBankTransferAction(action: 'confirm' | 'cancel', meta: { successKey: string; errorKey: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (offerId: string) => post<unknown>({ path: `/payments/bank-transfer/${offerId}/${action}` }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [Paths.Orders] });
    },
    meta,
  });
}

export function useConfirmBankTransfer() {
  return useBankTransferAction('confirm', {
    successKey: 'toastTransferConfirmed',
    errorKey: 'toastTransferConfirmError',
  });
}

export function useCancelBankTransfer() {
  return useBankTransferAction('cancel', {
    successKey: 'toastTransferCancelled',
    errorKey: 'toastTransferCancelError',
  });
}
