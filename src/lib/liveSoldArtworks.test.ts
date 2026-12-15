import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { createLiveSoldStore, liveSoldArtworks, useIsArtworkSold } from './liveSoldArtworks';

describe('createLiveSoldStore', () => {
  it('remembers marked ids and notifies only on a new one', () => {
    const store = createLiveSoldStore();
    const listener = vi.fn();
    store.subscribe(listener);
    expect(store.has('a')).toBe(false);
    store.mark('a');
    store.mark('a');
    expect(store.has('a')).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('treats a missing id (static demo work) as not sold', () => {
    expect(createLiveSoldStore().has(undefined)).toBe(false);
  });
});

describe('useIsArtworkSold', () => {
  it('follows the loaded data, then flips when the work is reported sold live', () => {
    const { result } = renderHook(() => useIsArtworkSold({ artworkId: 'live-1', status: 'IN_EXHIBITION' }));
    expect(result.current).toBe(false);
    act(() => liveSoldArtworks.mark('live-1'));
    expect(result.current).toBe(true);
  });

  it('is true for data already sold', () => {
    const { result } = renderHook(() => useIsArtworkSold({ artworkId: 'x', hasApprovedOffer: true }));
    expect(result.current).toBe(true);
  });
});
