// The one place that reads/writes the JWT. "Beni hatırla" decides where it
// lives: localStorage (survives closing the browser) or sessionStorage (gone
// with the tab). The server ends the session on its own clock either way.
const STORAGE_KEY = 'vea_access_token';

export function getAccessToken(): string | null {
  return sessionStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(STORAGE_KEY);
}

export function setAccessToken(token: string | null, remember = true): void {
  // Never in both: an old token in the other one would win or come back.
  sessionStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(STORAGE_KEY);
  if (token) (remember ? localStorage : sessionStorage).setItem(STORAGE_KEY, token);
}
