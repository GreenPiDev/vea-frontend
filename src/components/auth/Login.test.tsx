import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '../../lib/i18n';
import { AuthProvider } from '../../lib/auth/AuthContext';
import { getAccessToken } from '../../lib/api/authToken';
import Login from './Login';

const t = (key: string) => i18n.t(key);
const user = { id: '1', email: 'ada@example.com', role: 'VISITOR' };

function respond(status: number, body: unknown) {
  return { ok: status < 400, status, headers: { get: () => 'application/json' }, json: () => Promise.resolve(body) };
}

function sentBody(fetchMock: ReturnType<typeof vi.fn>, call = 0) {
  const [url, init] = fetchMock.mock.calls[call] as [string, { body: string }];
  return { url, body: JSON.parse(init.body) as Record<string, unknown> };
}

describe('Login', () => {
  const fetchMock = vi.fn();
  const onSuccess = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    fetchMock.mockReset();
    onSuccess.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <Login onSuccess={onSuccess} />
        </AuthProvider>
      </QueryClientProvider>,
    );
  });

  const type = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(t(label)), { target: { value } });
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name: t(name) }));

  it('signs in with a password, for this tab only when "remember me" is off', async () => {
    fetchMock.mockResolvedValue(respond(200, { accessToken: 'jwt', user }));
    type('authEmailLabel', 'ada@example.com');
    type('authPasswordLabel', 'Dogru1234');
    fireEvent.click(screen.getByLabelText(t('authRemember')));
    press('authLogin');

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(sentBody(fetchMock).body).toMatchObject({ email: 'ada@example.com', remember: false });
    expect(getAccessToken()).toBe('jwt');
    expect(localStorage.getItem('vea_access_token')).toBeNull();
  });

  it('shows why a sign-in failed', async () => {
    fetchMock.mockResolvedValue(respond(401, { code: 'INVALID_CREDENTIALS' }));
    type('authEmailLabel', 'ada@example.com');
    type('authPasswordLabel', 'yanlis');
    press('authLogin');
    expect((await screen.findByRole('alert')).textContent).toBe(t('authErrorInvalidCredentials'));
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('signs up only with both confirmations, then finishes with the e-mailed code', async () => {
    press('authRegisterLink');
    type('buyNowName', 'Ada');
    type('buyNowSurname', 'Yılmaz');
    type('authEmailLabel', 'ada@example.com');
    type('buyNowPhone', '5551112233');
    type('authPasswordLabel', 'Dogru1234');
    press('authRegisterSubmit');
    expect(screen.getAllByText(t('authErrorConsent'))).toHaveLength(3);
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock.mockResolvedValueOnce(respond(202, { status: 'sent', registrationId: 'reg-1' }));
    for (const box of screen.getAllByRole('checkbox')) fireEvent.click(box);
    press('authRegisterSubmit');
    await screen.findByLabelText(t('authCodePlaceholder'));
    expect(sentBody(fetchMock).body).toMatchObject({ phone: '+905551112233', kvkkAccepted: true });

    fetchMock.mockResolvedValueOnce(respond(200, { accessToken: 'jwt', user }));
    type('authCodePlaceholder', '123456');
    press('authVerifySubmit');
    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(sentBody(fetchMock, 1)).toMatchObject({
      url: expect.stringContaining('/auth/register/verify'),
      body: { registrationId: 'reg-1', code: '123456' },
    });
  });
});
