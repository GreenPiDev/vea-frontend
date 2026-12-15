import { describe, expect, it } from 'vitest';
import { restoreBackendUrls, rewriteBackendUrls } from './apiBase';

const BACKEND = 'http://localhost:3000';

describe('rewriteBackendUrls', () => {
  it('rewrites backend-absolute links to the proxy prefix, deeply', () => {
    const input = {
      imageUrl: `${BACKEND}/files?key=a.jpg`,
      artworkLinks: [{ artwork: { imageUrl: `${BACKEND}/files?key=b.jpg` } }],
    };
    expect(rewriteBackendUrls(input, BACKEND, '/api')).toEqual({
      imageUrl: '/api/files?key=a.jpg',
      artworkLinks: [{ artwork: { imageUrl: '/api/files?key=b.jpg' } }],
    });
  });

  it('leaves other strings, external URLs and non-strings untouched', () => {
    const input = {
      title: 'http://localhost:30001/x',
      external: 'https://upload.wikimedia.org/a.jpg',
      price: 1200,
      sold: false,
      note: null,
    };
    expect(rewriteBackendUrls(input, BACKEND, '/api')).toEqual(input);
  });
});

describe('restoreBackendUrls', () => {
  it('turns proxied links back into backend-absolute ones, deeply', () => {
    const input = {
      imageUrl: '/api/files?key=a.jpg',
      items: [{ url: '/api/files?key=b.jpg' }],
    };
    expect(restoreBackendUrls(input, BACKEND, '/api')).toEqual({
      imageUrl: `${BACKEND}/files?key=a.jpg`,
      items: [{ url: `${BACKEND}/files?key=b.jpg` }],
    });
  });

  it('round-trips a response through rewrite + restore unchanged', () => {
    const original = { imageUrl: `${BACKEND}/files?key=a.jpg`, title: '/apiary', price: 5, note: null };
    expect(restoreBackendUrls(rewriteBackendUrls(original, BACKEND, '/api'), BACKEND, '/api')).toEqual(original);
  });
});
