// Orders — paid purchases and their delivery (mirrors vea-api's src/orders/).
// Buyer: "Siparişlerim" (track, confirm delivery). Artist: "Satışlarım".
// Gallery admin: "Satışlar" (every sale of its artists, refunds). Shipping
// (carrier + tracking number) is done by the artist or a gallery admin.
import type { InvoiceInfo } from './checkout';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { patch, post } from '../client';
import { useApiGet, useApiGetPaged } from '../factory';
import type { ListQueryParams } from '../paged';
import { Paths } from '../paths';
import type { OfferKind, OfferStatus } from './offers';
import type { RevenueSnapshotRates, RevenueSplit } from './revenue';

export type DeliveryConfirmation = 'BUYER' | 'AUTO';

/** Delivery address snapshot taken at checkout (vea-api CheckoutAddress). */
export interface OrderAddress {
  contactName: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  zipCode?: string;
}

export interface OrderShipment {
  carrier: string;
  carrierName: string;
  trackingNumber: string;
  /** The carrier's tracking page for this number, null when the carrier has no linkable page. */
  trackingUrl: string | null;
  shippedAt: string;
  deliveredAt: string | null;
  deliveryConfirmation: DeliveryConfirmation | null;
}

export interface ApiOrder {
  id: string;
  kind: OfferKind;
  status: OfferStatus;
  /** Minor units — the artwork's price. */
  amount: number;
  /** Minor units — card: the buyer's share of the card fee, on top of the price (0 for bank transfers). */
  buyerFeeAmount: number;
  /** Minor units — what the buyer paid: amount + buyerFeeAmount. */
  totalCharged: number;
  currency: string;
  createdAt: string;
  /** The payment was given back (gallery cancelled it, or it arrived too late). */
  refunded: boolean;
  paymentMethod: 'CARD' | 'BANK_TRANSFER';
  /** Bank transfer: the code in the transfer's description. */
  paymentReference: string | null;
  /** While a bank transfer is awaited (status ACCEPTED): until when the artwork is held. */
  paymentDeadline: string | null;
  shippingAddress: OrderAddress | null;
  /** Detail page, buyer and gallery admin only. Null = an individual invoice to the buyer at the delivery address. */
  invoiceInfo?: InvoiceInfo | null;
  /** Business days the seller promised (the artwork's shippingDays when bought). Null on older bid orders. */
  shippingDays: number | null;
  /** When the seller must have handed the order to the carrier: the payment + shippingDays business days. Null until the payment is confirmed. */
  shipBy: string | null;
  artwork: { id: string; title: string; imageUrl: string; artistName: string };
  shipment: OrderShipment | null;
  /** SHIPPED only: when the order completes by itself if the buyer doesn't confirm. */
  autoDeliveryAt: string | null;
}

export interface ArtistPayout {
  /** Minor units. */
  amount: number;
  currency: string;
  iban: string | null;
  accountHolder: string | null;
  note: string | null;
  paidAt: string;
}

/** The artist's / gallery's view: who to ship to, the commission, and the artist's payout. */
export interface ApiSellerOrder extends ApiOrder {
  buyer: { email: string; name: string | null };
  /** Minor units — the platform's share; the artist's is amount − this. */
  commissionAmount: number | null;
  /** Minor units — what the gallery sends the artist once the order completes. */
  artistShare: number;
  /** The artist's own payout account entry (null fields = not given yet). */
  artistPayoutAccount: { accountHolder: string | null; iban: string | null };
  /** Set once the gallery has paid the artist. */
  payout: ArtistPayout | null;
  /** Gallery admins only: how the sale's money was shared out (null on orders from before revenue sharing). */
  revenue?: { split: RevenueSplit; rates: RevenueSnapshotRates } | null;
}

export interface Carrier {
  code: string;
  name: string;
}

const ORDERS_KEY = [Paths.Orders];

// The three order tables: server-side paged + searched, newest first.
export function useMyOrders(params: ListQueryParams) {
  return useApiGetPaged<ApiOrder>(`${Paths.Orders}/mine`, [...ORDERS_KEY, 'mine'], params);
}

export function useMySales(params: ListQueryParams, enabled = true) {
  return useApiGetPaged<ApiSellerOrder>(`${Paths.Orders}/sales`, [...ORDERS_KEY, 'sales'], params, { enabled });
}

export function useOrganizationSales(params: ListQueryParams, enabled = true) {
  return useApiGetPaged<ApiSellerOrder>(`${Paths.Orders}/organization`, [...ORDERS_KEY, 'organization'], params, {
    enabled,
  });
}

/** Detail page: the seller view (buyer + commission) for the artist/gallery, the buyer view for the buyer. */
export type ApiOrderDetail = ApiOrder &
  Partial<Pick<ApiSellerOrder, 'buyer' | 'commissionAmount' | 'artistShare' | 'artistPayoutAccount' | 'payout' | 'revenue'>> & {
    /** Buyer, bank transfer still awaited: where to send it. */
    bankTransfer?: { bankName: string; accountHolder: string; iban: string } | null;
  };

export function useOrder(orderId: string) {
  return useApiGet<ApiOrderDetail>(`${Paths.Orders}/${orderId}`, [...ORDERS_KEY, 'detail', orderId], {
    enabled: !!orderId,
    retry: false,
  });
}

export function useCarriers(enabled: boolean) {
  return useApiGet<Carrier[]>(`${Paths.Orders}/carriers`, [...ORDERS_KEY, 'carriers'], {
    enabled,
    staleTime: 60 * 60_000,
  });
}

// Every order mutation refreshes every order list ([Paths.Orders] prefix):
// the same order can be on screen as a sale and (for an admin who bought it) an order.
function useOrderMutation<TVars>(
  mutationFn: (vars: TVars) => Promise<unknown>,
  meta: { successKey: string; errorKey: string },
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ORDERS_KEY });
    },
    meta,
  });
}

export function useShipOrder() {
  return useOrderMutation(
    ({ orderId, carrier, trackingNumber }: { orderId: string; carrier: string; trackingNumber: string }) =>
      patch<ApiSellerOrder>({ path: `${Paths.Orders}/${orderId}/shipment`, payload: { carrier, trackingNumber } }),
    { successKey: 'toastOrderShipSuccess', errorKey: 'toastOrderShipError' },
  );
}

export function useConfirmDelivery() {
  return useOrderMutation(
    (orderId: string) => patch<ApiOrder>({ path: `${Paths.Orders}/${orderId}/confirm-delivery` }),
    { successKey: 'toastOrderDeliveredSuccess', errorKey: 'toastOrderDeliveredError' },
  );
}

export function useRefundOrder() {
  return useOrderMutation(
    (orderId: string) => post<ApiSellerOrder>({ path: `${Paths.Orders}/${orderId}/refund` }),
    { successKey: 'toastOrderRefundSuccess', errorKey: 'toastOrderRefundError' },
  );
}

// The gallery sent the artist their share of a completed sale.
export function usePayArtist() {
  return useOrderMutation(
    ({ orderId, note }: { orderId: string; note?: string }) =>
      post<ApiSellerOrder>({ path: `${Paths.Orders}/${orderId}/payout`, payload: { note } }),
    { successKey: 'toastArtistPaidSuccess', errorKey: 'toastArtistPaidError' },
  );
}
