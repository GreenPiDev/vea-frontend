import { describe, expect, it } from 'vitest';
import { activeFilterCount, catalogApiParams, catalogSearchParams, parseCatalogQuery } from './catalogQuery';
import { imageSrcSet, sizedImageUrl } from './imageUrl';

const parse = (search: string) => parseCatalogQuery(new URLSearchParams(search));

describe('catalogQuery', () => {
  it('keeps the plain page free of parameters', () => {
    expect(catalogSearchParams(parse('')).toString()).toBe('');
    expect(activeFilterCount(parse(''))).toBe(0);
  });

  it('survives a round trip through the URL', () => {
    const url = 'q=deniz&category=PAINTING&orientation=SQUARE&size=large&currency=EUR&min=100&max=2500.5&forSale=1&sort=priceAsc&page=3';
    expect(catalogSearchParams(parse(url)).toString()).toBe(url);
  });

  it('ignores values the server would refuse', () => {
    expect(parse('category=X&size=huge&sort=foo&page=-2&min=abc&currency=XXX')).toEqual(parse(''));
  });

  it('sends a price limit in minor units with its currency, and no currency without a limit', () => {
    expect(catalogApiParams(parse('currency=EUR')).currency).toBeUndefined();
    expect(catalogApiParams(parse('min=1500.5'))).toMatchObject({ currency: 'TRY', minPrice: 150050, maxPrice: undefined });
  });
});

describe('sizedImageUrl', () => {
  it('asks for a smaller copy of our own images only', () => {
    const ours = 'https://api.example.com/files?key=VEA%2Fa.webp';
    expect(sizedImageUrl(ours, 480)).toBe(`${ours}&size=480`);
    expect(imageSrcSet(ours)).toContain('960w');
    expect(sizedImageUrl('https://elsewhere.com/a.jpg', 480)).toBe('https://elsewhere.com/a.jpg');
    expect(imageSrcSet('https://elsewhere.com/a.jpg')).toBeUndefined();
  });
});
