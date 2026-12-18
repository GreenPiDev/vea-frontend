import { describe, expect, it } from 'vitest';
import { foldForSearch } from './searchText';

describe('foldForSearch', () => {
  it.each([
    ['ışık', 'Işık Oyunu'],
    ['IŞIK', 'barışık'],
    ['istanbul', 'İSTANBUL'],
    ['interior', 'Interior'],
    ['ÇERÇEVE', 'Çerçeve'],
  ])('"%s" finds "%s"', (term, text) => {
    expect(foldForSearch(text)).toContain(foldForSearch(term));
  });
});
