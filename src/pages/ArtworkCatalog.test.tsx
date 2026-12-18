import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ArtworkCatalog from './ArtworkCatalog';
import ArtworkPage from './ArtworkPage';
import { AuthProvider } from '../lib/auth/AuthContext';
import i18n from '../lib/i18n';

const artwork = {
  id: 'a1',
  title: 'Deniz',
  artistDisplayName: 'Ayşe',
  heightCm: 50,
  widthCm: 70,
  category: 'PAINTING',
  priceAmount: 150000,
  currency: 'TRY',
  imageUrl: 'http://api/files?key=VEA%2Fa.webp',
  status: 'IN_EXHIBITION',
  hasApprovedOffer: false,
  exhibition: { id: 'ex1', title: 'Karma Sergi' },
};

const requests: string[] = [];

function renderAt(path: string) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/artworks" element={<ArtworkCatalog />} />
            <Route path="/artworks/:id" element={<ArtworkPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  requests.length = 0;
  Element.prototype.scrollTo = vi.fn() as never;
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      requests.push(url);
      const body = url.includes('/artworks/catalog')
        ? { items: [artwork], total: 1, page: 1, pageSize: 24 }
        : url.endsWith('/views')
          ? { count: 3, bidderCount: 0 }
          : url.includes('/questions')
            ? { items: [], total: 0, page: 1, pageSize: 3 }
            : artwork;
      return Promise.resolve(Response.json(body));
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe('ArtworkCatalog', () => {
  it('sends the filters in the URL and the ones picked on the page', async () => {
    renderAt('/artworks?category=PAINTING');
    expect(await screen.findByText('Deniz')).toBeInTheDocument();
    expect(requests.some((url) => url.includes('/artworks/catalog') && url.includes('category=PAINTING'))).toBe(true);

    fireEvent.change(screen.getByLabelText(i18n.t('catalogSize')), { target: { value: 'large' } });
    await waitFor(() =>
      expect(requests.some((url) => url.includes('category=PAINTING') && url.includes('size=large'))).toBe(true),
    );
  });

  it('leads to the artwork page, which leads on into the exhibition', async () => {
    renderAt('/artworks');
    fireEvent.click(await screen.findByText('Deniz'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Deniz' })).toBeInTheDocument();
    expect(screen.getByText(i18n.t('artworkSeeInExhibition')).closest('a')).toHaveAttribute(
      'href',
      '/exhibition/ex1?artwork=a1',
    );
    // Counted as a view of the artwork, not of an exhibition.
    await waitFor(() => expect(requests.some((url) => url.endsWith('/artworks/a1/views'))).toBe(true));
  });
});
