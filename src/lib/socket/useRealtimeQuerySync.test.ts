import { describe, expect, it } from 'vitest';
import { REALTIME_INVALIDATION_MAP, resolveInvalidationKeys } from './useRealtimeQuerySync';
import { SOCKET_EVENTS } from './socketEvents';
import { Paths } from '../api/paths';

const notificationEntry = REALTIME_INVALIDATION_MAP.find((e) => e.event === SOCKET_EVENTS.NotificationCreated)!;

describe('resolveInvalidationKeys', () => {
  it('refreshes the seller offer list on OFFER_CREATED', () => {
    const keys = resolveInvalidationKeys(notificationEntry, { id: 'n1', type: 'OFFER_CREATED', payload: {} });
    expect(keys).toContainEqual([Paths.OffersMineSelling]);
    expect(keys).toContainEqual([Paths.Notifications]);
  });

  it('refreshes the seller offer list on OFFER_UPDATED', () => {
    const keys = resolveInvalidationKeys(notificationEntry, { type: 'OFFER_UPDATED' });
    expect(keys).toContainEqual([Paths.OffersMineSelling]);
  });

  it('refreshes the seller offer list on OFFER_CANCELLED', () => {
    const keys = resolveInvalidationKeys(notificationEntry, { type: 'OFFER_CANCELLED' });
    expect(keys).toContainEqual([Paths.OffersMineSelling]);
    expect(keys).toContainEqual([Paths.Notifications]);
  });

  it('refreshes buyer + seller offer lists on OFFER_DECISION', () => {
    const keys = resolveInvalidationKeys(notificationEntry, { type: 'OFFER_DECISION' });
    expect(keys).toContainEqual([Paths.OffersMineBuying]);
    expect(keys).toContainEqual([Paths.OffersMineSelling]);
  });

  it('refreshes the artist + admin favorite counts on ARTWORK_FAVORITED', () => {
    const keys = resolveInvalidationKeys(notificationEntry, { type: 'ARTWORK_FAVORITED' });
    expect(keys).toContainEqual([Paths.ArtworksMine]);
    expect(keys).toContainEqual([Paths.Artworks, 'organization']);
    expect(keys).not.toContainEqual([Paths.OffersMineSelling]);
  });

  it('refreshes the order lists and an open result page on PURCHASE_COMPLETED', () => {
    const keys = resolveInvalidationKeys(notificationEntry, { type: 'PURCHASE_COMPLETED' });
    expect(keys).toContainEqual([Paths.Orders]);
    expect(keys).toContainEqual(['/offers']);
    expect(keys).not.toContainEqual([Paths.OffersMineSelling]);
  });

  it.each([
    'ARTWORK_PURCHASED',
    'ORDER_SHIPPED',
    'ORDER_DELIVERED',
    'ORDER_REFUNDED',
    'TRANSFER_AWAITED',
    'TRANSFER_CANCELLED',
    'ARTIST_PAID',
  ])(
    'refreshes the order lists on %s',
    (type) => {
      const keys = resolveInvalidationKeys(notificationEntry, { type });
      expect(keys).toContainEqual([Paths.Orders]);
    },
  );

  it.each(['QUESTION_ASKED', 'QUESTION_ANSWERED'])('refreshes the question lists on %s', (type) => {
    expect(resolveInvalidationKeys(notificationEntry, { type })).toContainEqual([Paths.Questions]);
  });

  it('does not refetch offer lists for unrelated notification types', () => {
    const keys = resolveInvalidationKeys(notificationEntry, { type: 'ARTWORK_REMOVAL_REQUESTED' });
    expect(keys).not.toContainEqual([Paths.OffersMineSelling]);
    expect(keys).toContainEqual([Paths.ArtworksMine]);
  });

  it('falls back to base keys for unknown or malformed payloads', () => {
    expect(resolveInvalidationKeys(notificationEntry, undefined)).toEqual(notificationEntry.invalidateKeys);
    expect(resolveInvalidationKeys(notificationEntry, { type: 42 })).toEqual(notificationEntry.invalidateKeys);
    expect(resolveInvalidationKeys(notificationEntry, { type: 'SOMETHING_NEW' })).toEqual(notificationEntry.invalidateKeys);
  });
});
