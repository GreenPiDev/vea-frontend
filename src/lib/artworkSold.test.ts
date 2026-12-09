import { describe, expect, it } from 'vitest';
import { isArtworkSold } from './artworkSold';

describe('isArtworkSold', () => {
  it('is true for the real SOLD status', () => {
    expect(isArtworkSold({ status: 'SOLD' })).toBe(true);
  });

  it('is true once the artist approved an offer, whatever the status', () => {
    expect(isArtworkSold({ status: 'IN_EXHIBITION', hasApprovedOffer: true })).toBe(true);
  });

  it('is false for an open artwork', () => {
    expect(isArtworkSold({ status: 'IN_EXHIBITION', hasApprovedOffer: false })).toBe(false);
    expect(isArtworkSold({ status: 'LISTED' })).toBe(false);
    expect(isArtworkSold({})).toBe(false);
  });
});
