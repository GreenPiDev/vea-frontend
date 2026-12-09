import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useSetFavorite } from './favorites';
import { Paths } from '../paths';

const IDS_KEY = [Paths.FavoritesMine, 'ids'];

function setup(initialIds: string[]) {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  queryClient.setQueryData(IDS_KEY, initialIds);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, ...renderHook(() => useSetFavorite(), { wrapper }) };
}

function response(ok: boolean, status = 200) {
  return {
    ok,
    status,
    headers: { get: () => 'application/json' },
    json: () => Promise.resolve(ok ? { favorited: true } : { message: 'nope' }),
  } as unknown as Response;
}

describe('useSetFavorite', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('adds optimistically and POSTs to the favorite endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(true));
    vi.stubGlobal('fetch', fetchMock);
    const { result, queryClient } = setup(['a']);

    act(() => result.current.mutate({ artworkId: 'b', favorite: true }));
    await waitFor(() => expect(queryClient.getQueryData(IDS_KEY)).toEqual(['a', 'b']));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/artworks\/b\/favorite$/);
    expect(init.method).toBe('POST');
  });

  it('removes optimistically with DELETE', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(true));
    vi.stubGlobal('fetch', fetchMock);
    const { result, queryClient } = setup(['a', 'b']);

    act(() => result.current.mutate({ artworkId: 'a', favorite: false }));
    await waitFor(() => expect(queryClient.getQueryData(IDS_KEY)).toEqual(['b']));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchMock.mock.calls[0][1].method).toBe('DELETE');
  });

  it('rolls back the optimistic change when the request fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(false, 403)));
    const { result, queryClient } = setup(['a']);

    act(() => result.current.mutate({ artworkId: 'b', favorite: true }));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(queryClient.getQueryData(IDS_KEY)).toEqual(['a']);
  });
});
