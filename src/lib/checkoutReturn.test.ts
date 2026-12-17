import { beforeEach, describe, expect, it } from 'vitest';
import { readCheckoutReturn, saveCheckoutReturn } from './checkoutReturn';

describe('checkoutReturn', () => {
  beforeEach(() => sessionStorage.clear());

  it('returns the path saved for the same purchase', () => {
    saveCheckoutReturn({ path: '/exhibition/ex-1', offerId: 'o1' });
    expect(readCheckoutReturn('o1')).toBe('/exhibition/ex-1');
  });

  it('ignores an entry saved for another purchase', () => {
    saveCheckoutReturn({ path: '/exhibition/ex-1', offerId: 'o1' });
    expect(readCheckoutReturn('o2')).toBeNull();
    expect(readCheckoutReturn(null)).toBeNull();
  });

  it.each(['https://evil.example', '//evil.example/x', 'exhibition/ex-1'])(
    'never returns a non in-app path (%s)',
    (path) => {
      saveCheckoutReturn({ path, offerId: 'o1' });
      expect(readCheckoutReturn('o1')).toBeNull();
    },
  );

  it('survives garbage in storage', () => {
    sessionStorage.setItem('vea.checkoutReturn', '{not json');
    expect(readCheckoutReturn('o1')).toBeNull();
  });
});
