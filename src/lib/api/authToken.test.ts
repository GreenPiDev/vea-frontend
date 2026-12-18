import { beforeEach, describe, expect, it } from 'vitest';
import { getAccessToken, setAccessToken } from './authToken';

describe('access token storage', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('"remember me" decides whether it outlives the tab', () => {
    setAccessToken('kept', true);
    expect(localStorage.length).toBe(1);
    setAccessToken('brief', false);
    expect(localStorage.length).toBe(0);
    expect(getAccessToken()).toBe('brief');
  });

  it('signing out clears both', () => {
    setAccessToken('brief', false);
    setAccessToken(null);
    expect(getAccessToken()).toBeNull();
  });
});
