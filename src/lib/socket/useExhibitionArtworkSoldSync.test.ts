import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useExhibitionArtworkSoldSync } from './useExhibitionArtworkSoldSync';
import { SOCKET_EVENTS } from './socketEvents';
import { liveSoldArtworks } from '../liveSoldArtworks';

const handlers = new Map<string, (payload: unknown) => void>();
const fakeSocket = {
  connected: true,
  connect: vi.fn(),
  emit: vi.fn(),
  on: vi.fn((event: string, handler: (payload: unknown) => void) => {
    handlers.set(event, handler);
  }),
  off: vi.fn((event: string) => {
    handlers.delete(event);
  }),
};

vi.mock('socket.io-client', () => ({
  io: () => fakeSocket,
}));

describe('useExhibitionArtworkSoldSync', () => {
  beforeEach(() => {
    handlers.clear();
    vi.clearAllMocks();
  });

  it('marks the artwork sold when the event is for this exhibition', () => {
    renderHook(() => useExhibitionArtworkSoldSync('exh-1'));
    handlers.get(SOCKET_EVENTS.ExhibitionArtworkSold)?.({ exhibitionId: 'exh-1', artworkId: 'art-a' });
    expect(liveSoldArtworks.has('art-a')).toBe(true);
  });

  it('ignores an event for another exhibition', () => {
    renderHook(() => useExhibitionArtworkSoldSync('exh-1'));
    handlers.get(SOCKET_EVENTS.ExhibitionArtworkSold)?.({ exhibitionId: 'exh-2', artworkId: 'art-b' });
    expect(liveSoldArtworks.has('art-b')).toBe(false);
  });

  it('does not listen without an exhibition and stops listening on unmount', () => {
    renderHook(() => useExhibitionArtworkSoldSync(undefined));
    expect(fakeSocket.on).not.toHaveBeenCalled();

    const { unmount } = renderHook(() => useExhibitionArtworkSoldSync('exh-1'));
    unmount();
    expect(handlers.has(SOCKET_EVENTS.ExhibitionArtworkSold)).toBe(false);
  });
});
