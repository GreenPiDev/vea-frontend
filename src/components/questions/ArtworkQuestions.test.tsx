import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '../../lib/i18n';
import ArtworkQuestions from './ArtworkQuestions';

const auth = vi.hoisted(() => ({ isAuthenticated: true }));
vi.mock('../../lib/auth/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../auth/Login', () => ({ default: () => <p>login-form</p> }));

const t = (key: string, opts?: Record<string, unknown>) => i18n.t(key, opts);
const respond = (status: number, body: unknown) => ({
  ok: status < 400,
  status,
  headers: { get: () => 'application/json' },
  json: () => Promise.resolve(body),
});
const item = { id: 'q1', question: 'Çerçeve dahil mi?', answer: 'Evet', answeredAt: '2026-12-18T08:00:00Z' };

function Card({ canAsk = true }: { canAsk?: boolean }) {
  const [asking, setAsking] = useState(false);
  return <ArtworkQuestions artworkId="a1" canAsk={canAsk} asking={asking} onAskingChange={setAsking} />;
}

describe('ArtworkQuestions', () => {
  const fetchMock = vi.fn();
  let posted: { status: number; body: unknown };
  let list: { items: unknown[]; total: number };

  beforeEach(() => {
    auth.isAuthenticated = true;
    posted = { status: 201, body: { id: 'q2' } };
    list = { items: [item], total: 1 };
    fetchMock.mockReset();
    fetchMock.mockImplementation((_url: string, init: { method: string }) =>
      Promise.resolve(
        init.method === 'POST' ? respond(posted.status, posted.body) : respond(200, { ...list, page: 1, pageSize: 3 }),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
  });

  const show = (canAsk?: boolean) =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Card canAsk={canAsk} />
      </QueryClientProvider>,
    );
  const press = (key: string) => fireEvent.click(screen.getByRole('button', { name: t(key) }));
  const posts = () => fetchMock.mock.calls.filter(([, init]) => (init as { method: string }).method === 'POST');

  it('shows answered questions and sends a new one', async () => {
    show();
    expect(await screen.findByText('Çerçeve dahil mi?')).toBeTruthy();
    press('questionAsk');
    fireEvent.change(screen.getByLabelText(t('questionLabel')), { target: { value: '  Kargo sigortalı mı?  ' } });
    press('questionSubmit');
    expect(await screen.findByText(t('questionSent'))).toBeTruthy();
    const [[url, init]] = posts() as [string, { body: string }][];
    expect(url).toContain('/artworks/a1/questions');
    expect(JSON.parse(init.body)).toEqual({ question: 'Kargo sigortalı mı?' });
  });

  it('keeps the text and says why when the limit is reached', async () => {
    posted = { status: 429, body: { code: 'QUESTION_LIMIT' } };
    show();
    press('questionAsk');
    const field = screen.getByLabelText<HTMLTextAreaElement>(t('questionLabel'));
    fireEvent.change(field, { target: { value: 'Bir soru daha' } });
    press('questionSubmit');
    expect((await screen.findByRole('alert')).textContent).toBe(t('questionLimit'));
    expect(field.value).toBe('Bir soru daha');
  });

  it('asks a signed-out visitor to sign in first', () => {
    auth.isAuthenticated = false;
    show();
    press('questionAsk');
    expect(screen.getByText('login-form')).toBeTruthy();
    expect(screen.queryByLabelText(t('questionLabel'))).toBeNull();
  });

  it('shows nothing when there is neither a question nor the right to ask', async () => {
    list = { items: [], total: 0 };
    const { container } = show(false);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await waitFor(() => expect(container.innerHTML).toBe(''));
  });
});
