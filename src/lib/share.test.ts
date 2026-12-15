import { afterEach, describe, expect, it, vi } from 'vitest';
import { artworkShareUrl, exhibitionShareUrl, shareLink, sharedArtworkIdFromSearch } from './share';

vi.mock('./copyToClipboard', () => ({ copyToClipboard: vi.fn(async () => true) }));
import { copyToClipboard } from './copyToClipboard';

const ORIGIN = 'https://vea.example';

describe('share urls', () => {
  it('builds the exhibition route', () => {
    expect(exhibitionShareUrl('ex1', ORIGIN)).toBe('https://vea.example/exhibition/ex1');
  });

  it('adds the artwork param and round-trips it', () => {
    const url = artworkShareUrl('ex1', 'art 1', ORIGIN);
    expect(url).toBe('https://vea.example/exhibition/ex1?artwork=art%201');
    expect(sharedArtworkIdFromSearch(new URL(url).search)).toBe('art 1');
  });

  it('reads no artwork from an empty or missing param', () => {
    expect(sharedArtworkIdFromSearch('')).toBeNull();
    expect(sharedArtworkIdFromSearch('?artwork=')).toBeNull();
  });
});

describe('shareLink', () => {
  const payload = { url: `${ORIGIN}/exhibition/ex1`, title: 'Sergi' };
  const originalShare = navigator.share;
  const originalCanShare = navigator.canShare;

  afterEach(() => {
    Object.assign(navigator, { share: originalShare, canShare: originalCanShare });
    vi.mocked(copyToClipboard).mockClear();
  });

  it('copies on desktop even when a share sheet exists', async () => {
    const share = vi.fn();
    Object.assign(navigator, { share });
    expect(await shareLink(payload, { preferNativeShare: false })).toBe('copied');
    expect(share).not.toHaveBeenCalled();
    expect(copyToClipboard).toHaveBeenCalledWith(payload.url);
  });

  it('uses the share sheet on touch devices', async () => {
    const share = vi.fn(async () => {});
    Object.assign(navigator, { share, canShare: () => true });
    expect(await shareLink(payload, { preferNativeShare: true })).toBe('shared');
    expect(copyToClipboard).not.toHaveBeenCalled();
  });

  it('reports a dismissed sheet as cancelled, without copying', async () => {
    Object.assign(navigator, {
      share: vi.fn(async () => {
        throw new DOMException('dismissed', 'AbortError');
      }),
      canShare: () => true,
    });
    expect(await shareLink(payload, { preferNativeShare: true })).toBe('cancelled');
    expect(copyToClipboard).not.toHaveBeenCalled();
  });

  it('falls back to copying when the sheet fails or is missing', async () => {
    Object.assign(navigator, {
      share: vi.fn(async () => {
        throw new DOMException('no activation', 'NotAllowedError');
      }),
      canShare: () => true,
    });
    expect(await shareLink(payload, { preferNativeShare: true })).toBe('copied');
    Object.assign(navigator, { share: undefined });
    expect(await shareLink(payload, { preferNativeShare: true })).toBe('copied');
  });

  it('reports a failed copy', async () => {
    vi.mocked(copyToClipboard).mockResolvedValueOnce(false);
    expect(await shareLink(payload, { preferNativeShare: false })).toBe('failed');
  });
});
