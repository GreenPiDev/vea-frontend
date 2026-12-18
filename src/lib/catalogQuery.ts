// The "Eserler" page's search, filters, sort and page, kept in the URL (not
// in usePagedListState like the panel tables): a filtered list can be shared,
// and "back" from an artwork returns to the same results.
import type { ListQueryParams } from './api/paged';
import { SUPPORTED_CURRENCIES } from './currencies';
import { toMinorUnits } from './offerAmount';

export const CATALOG_PAGE_SIZE = 24;
export const DEFAULT_PRICE_CURRENCY = 'TRY';

// Mirrors vea-api's CatalogQueryDto.
export const CATALOG_CATEGORIES = ['PAINTING', 'SCULPTURE', 'PHOTOGRAPHY', 'OTHER'] as const;
export const CATALOG_ORIENTATIONS = ['PORTRAIT', 'LANDSCAPE', 'SQUARE'] as const;
export const CATALOG_SIZES = ['small', 'medium', 'large'] as const;
export const CATALOG_SORTS = ['newest', 'priceAsc', 'priceDesc'] as const;

export interface CatalogQuery {
  search: string;
  category: string;
  orientation: string;
  size: string;
  /** What the price limits are in. Not a filter: vea-api compares other currencies at today's rate. */
  currency: string;
  /** Major units, as typed ("1500.5"). */
  minPrice: string;
  maxPrice: string;
  forSale: boolean;
  sort: string;
  page: number;
}

const oneOf = (value: string | null, allowed: readonly string[], fallback = '') =>
  value !== null && allowed.includes(value) ? value : fallback;

const price = (value: string | null) =>
  value && /^\d+(\.\d{1,2})?$/.test(value) && Number.isSafeInteger(toMinorUnits(Number(value))) ? value : '';

/** Anything the URL has wrong (hand-edited, outdated link) is ignored rather than sent on. */
export function parseCatalogQuery(params: URLSearchParams): CatalogQuery {
  const page = Number(params.get('page'));
  const minPrice = price(params.get('min'));
  const maxPrice = price(params.get('max'));
  const currency = oneOf(params.get('currency'), SUPPORTED_CURRENCIES);
  return {
    search: (params.get('q') ?? '').trim().slice(0, 100),
    category: oneOf(params.get('category'), CATALOG_CATEGORIES),
    orientation: oneOf(params.get('orientation'), CATALOG_ORIENTATIONS),
    size: oneOf(params.get('size'), CATALOG_SIZES),
    currency: currency || DEFAULT_PRICE_CURRENCY,
    minPrice,
    maxPrice,
    forSale: params.get('forSale') === '1',
    sort: oneOf(params.get('sort'), CATALOG_SORTS, 'newest'),
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

/** Only what differs from the defaults, so the plain page stays `/artworks`. */
export function catalogSearchParams(query: CatalogQuery): URLSearchParams {
  const params = new URLSearchParams();
  const set = (key: string, value: string) => value && params.set(key, value);
  set('q', query.search);
  set('category', query.category);
  set('orientation', query.orientation);
  set('size', query.size);
  set('currency', query.currency === DEFAULT_PRICE_CURRENCY ? '' : query.currency);
  set('min', query.minPrice);
  set('max', query.maxPrice);
  set('forSale', query.forSale ? '1' : '');
  set('sort', query.sort === 'newest' ? '' : query.sort);
  set('page', query.page > 1 ? String(query.page) : '');
  return params;
}

export function catalogApiParams(query: CatalogQuery): ListQueryParams {
  return {
    page: query.page,
    pageSize: CATALOG_PAGE_SIZE,
    search: query.search,
    category: query.category,
    orientation: query.orientation,
    size: query.size,
    currency: query.minPrice || query.maxPrice ? query.currency : undefined,
    minPrice: query.minPrice ? toMinorUnits(Number(query.minPrice)) : undefined,
    maxPrice: query.maxPrice ? toMinorUnits(Number(query.maxPrice)) : undefined,
    availability: query.forSale ? 'forSale' : undefined,
    sort: query.sort,
  };
}

/** How many filters are on (search, sort and page aren't filters). */
export function activeFilterCount(query: CatalogQuery): number {
  const { category, orientation, size, minPrice, maxPrice, forSale } = query;
  return [category, orientation, size, minPrice || maxPrice, forSale].filter(Boolean).length;
}
