import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import Header from '../components/layout/Header';
import GroupedAmountInput from '../components/common/GroupedAmountInput';
import Pagination from '../components/common/Pagination';
import SearchField, { listFilterSelectClass } from '../components/common/SearchField';
import { useArtworkCatalog, type ApiCatalogArtwork } from '../lib/api/domains/artworks';
import {
  CATALOG_CATEGORIES,
  CATALOG_ORIENTATIONS,
  CATALOG_PAGE_SIZE,
  CATALOG_SIZES,
  CATALOG_SORTS,
  DEFAULT_PRICE_CURRENCY,
  activeFilterCount,
  catalogApiParams,
  catalogSearchParams,
  parseCatalogQuery,
  type CatalogQuery,
} from '../lib/catalogQuery';
import { SUPPORTED_CURRENCIES, currencySymbol } from '../lib/currencies';
import { currentIntlLocale } from '../lib/i18n';
import { imageSrcSet, sizedImageUrl } from '../lib/imageUrl';
import { artworkPagePath } from '../lib/share';
import { SEARCH_DEBOUNCE_MS } from '../lib/usePagedListState';

const CATEGORY_KEYS = {
  PAINTING: 'categoryPainting',
  SCULPTURE: 'categorySculpture',
  PHOTOGRAPHY: 'categoryPhotography',
  OTHER: 'categoryOther',
};
const ORIENTATION_KEYS = {
  PORTRAIT: 'orientationPortrait',
  LANDSCAPE: 'orientationLandscape',
  SQUARE: 'orientationSquare',
};
const SIZE_KEYS = { small: 'catalogSizeSmall', medium: 'catalogSizeMedium', large: 'catalogSizeLarge' };
const SORT_KEYS = { newest: 'catalogSortNewest', priceAsc: 'catalogSortPriceAsc', priceDesc: 'catalogSortPriceDesc' };

const GRID = 'grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-10 md:grid-cols-3 xl:grid-cols-4';

/** Where each visited list was scrolled to, by history entry: "back" from an artwork lands on the same card. */
const scrollPositions = new Map<string, number>();

/**
 * "Eserler" — the shop side of the site: every work on show as a searchable,
 * filterable grid, for visitors who'd rather browse than walk an exhibition.
 * The whole state lives in the URL (lib/catalogQuery.ts).
 */
export default function ArtworkCatalog() {
  const { t } = useTranslation();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = parseCatalogQuery(searchParams);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { data, isLoading, isFetching, isError, refetch } = useArtworkCatalog(catalogApiParams(query));
  const filterCount = activeFilterCount(query);

  useLayoutEffect(() => {
    scrollRef.current?.scrollTo(0, scrollPositions.get(location.key) ?? 0);
  }, [location.key]);

  // Any change but the page itself is a new result set: back to page 1. Replaces the history entry, so "back"
  // leaves the list instead of undoing filters one by one; pages are steps of their own.
  function update(changes: Partial<CatalogQuery>) {
    const isPaging = changes.page !== undefined;
    setSearchParams((current) => catalogSearchParams({ ...parseCatalogQuery(current), page: 1, ...changes }), {
      replace: !isPaging,
    });
  }

  const select = (
    value: string,
    label: string,
    options: readonly { value: string; label: string }[],
    onChange: (value: string) => void,
  ) => (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`${listFilterSelectClass} w-full sm:w-auto`}
    >
      <option value="">{t('listFilterAll', { label })}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );

  return (
    <div
      ref={scrollRef}
      onScroll={(e) => scrollPositions.set(location.key, e.currentTarget.scrollTop)}
      className="fixed inset-0 overflow-y-auto bg-brand-50 text-brand-950"
    >
      <Header scrollTargetRef={scrollRef} solid />
      <main className="mx-auto flex min-h-full max-w-7xl flex-col px-4 pb-12 pt-24 sm:px-6">
        <h1 className="font-display text-4xl sm:text-5xl">{t('catalogTitle')}</h1>
        <p className="mt-2 text-base text-brand-700">{t('catalogSubtitle')}</p>

        <div className="mt-8 flex flex-wrap items-center gap-2">
          <CatalogSearch
            search={query.search}
            onSearch={(search) => update({ search })}
            status={
              isFetching && !isLoading
                ? t('listLoading')
                : data
                  ? t('listResultCount', { count: data.total })
                  : undefined
            }
          />
          <button
            type="button"
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
            className={`${listFilterSelectClass} flex-1 font-medium sm:hidden`}
          >
            {filterCount > 0 ? t('catalogFiltersActive', { n: filterCount }) : t('catalogFilters')}
          </button>
          <select
            aria-label={t('catalogSort')}
            value={query.sort}
            onChange={(e) => update({ sort: e.target.value })}
            className={`${listFilterSelectClass} flex-1 sm:flex-none`}
          >
            {CATALOG_SORTS.map((sort) => (
              <option key={sort} value={sort}>
                {t(SORT_KEYS[sort])}
              </option>
            ))}
          </select>
        </div>

        <div
          className={`mt-2 grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap ${filtersOpen ? 'grid' : 'hidden'}`}
        >
          {select(
            query.category,
            t('catalogCategory'),
            CATALOG_CATEGORIES.map((value) => ({ value, label: t(CATEGORY_KEYS[value]) })),
            (category) => update({ category }),
          )}
          {select(
            query.orientation,
            t('catalogOrientation'),
            CATALOG_ORIENTATIONS.map((value) => ({ value, label: t(ORIENTATION_KEYS[value]) })),
            (orientation) => update({ orientation }),
          )}
          {select(
            query.size,
            t('catalogSize'),
            CATALOG_SIZES.map((value) => ({ value, label: t(SIZE_KEYS[value]) })),
            (size) => update({ size }),
          )}
          <PriceFilter
            key={`${query.minPrice}|${query.maxPrice}|${query.currency}`}
            min={query.minPrice}
            max={query.maxPrice}
            currency={query.currency}
            onApply={update}
          />
          <label className="flex h-11 cursor-pointer items-center gap-2 px-1 text-sm text-brand-900">
            <input
              type="checkbox"
              checked={query.forSale}
              onChange={(e) => update({ forSale: e.target.checked })}
              className="h-4 w-4 cursor-pointer accent-brand-700"
            />
            {t('catalogForSaleOnly')}
          </label>
          {filterCount > 0 && (
            <button
              type="button"
              onClick={() =>
                update({
                  category: '',
                  orientation: '',
                  size: '',
                  currency: DEFAULT_PRICE_CURRENCY,
                  minPrice: '',
                  maxPrice: '',
                  forSale: false,
                })
              }
              className="h-11 cursor-pointer px-2 text-sm font-medium text-brand-700 underline underline-offset-4 hover:text-brand-950"
            >
              {t('catalogClearFilters')}
            </button>
          )}
        </div>

        <div className="mt-8 flex-1">
          {isLoading && (
            <ul className={GRID} aria-busy="true" aria-label={t('listLoading')}>
              {Array.from({ length: 8 }, (_, i) => (
                <li key={i} className="aspect-[4/5] rounded-lg bg-brand-100 motion-safe:animate-pulse" />
              ))}
            </ul>
          )}
          {isError && !data && (
            <div className="py-16 text-center text-brand-700">
              <p>{t('catalogError')}</p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="mt-4 cursor-pointer rounded-lg bg-brand-900 px-5 py-2.5 text-sm font-medium text-brand-50 hover:bg-brand-800"
              >
                {t('catalogRetry')}
              </button>
            </div>
          )}
          {data && data.items.length === 0 && (
            <p className="py-16 text-center text-brand-700">
              {t(query.search || filterCount > 0 || query.page > 1 ? 'listNoResults' : 'catalogEmpty')}
            </p>
          )}
          {data && data.items.length > 0 && (
            <ul className={GRID}>
              {data.items.map((artwork) => (
                <CatalogCard key={artwork.id} artwork={artwork} />
              ))}
            </ul>
          )}
        </div>

        {data && (
          <div className="mt-12">
            <Pagination
              page={query.page}
              pageSize={CATALOG_PAGE_SIZE}
              total={data.total}
              onPageChange={(page) => update({ page })}
              tone="light"
            />
          </div>
        )}
      </main>
    </div>
  );
}

/** The search box: typing shows at once, the URL (and the request) follows after a pause. */
function CatalogSearch({
  search,
  onSearch,
  status,
}: {
  search: string;
  onSearch: (search: string) => void;
  status?: string;
}) {
  const { t } = useTranslation();
  const [input, setInput] = useState(search);
  const onSearchRef = useRef(onSearch);
  useEffect(() => {
    onSearchRef.current = onSearch;
  });

  // The URL changed on its own (back/forward): follow it, unless it just caught up with what was typed.
  const [seenSearch, setSeenSearch] = useState(search);
  if (search !== seenSearch) {
    setSeenSearch(search);
    if (search !== input.trim()) setInput(search);
  }

  useEffect(() => {
    const next = input.trim().slice(0, 100);
    if (next === search) return;
    const id = setTimeout(() => onSearchRef.current(next), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [input, search]);

  return (
    <SearchField value={input} onChange={setInput} placeholder={t('catalogSearchPlaceholder')} status={status} />
  );
}

/** A price range in the visitor's currency; works priced in others are matched at today's rate. */
function PriceFilter({
  min,
  max,
  currency,
  onApply,
}: {
  min: string;
  max: string;
  currency: string;
  onApply: (limits: { minPrice: string; maxPrice: string; currency: string }) => void;
}) {
  const { t } = useTranslation();
  const [minInput, setMinInput] = useState(min);
  const [maxInput, setMaxInput] = useState(max);
  const [currencyInput, setCurrencyInput] = useState(currency);
  // The currency alone changes nothing: it only says what the limits are in.
  const changed = 
    minInput !== min || maxInput !== max || (currencyInput !== currency && (minInput !== '' || maxInput !== ''));
  const inputClass = `${listFilterSelectClass} w-full cursor-text tabular-nums placeholder:text-brand-400 sm:w-32`;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (changed) onApply({ minPrice: minInput, maxPrice: maxInput, currency: currencyInput });
  }

  return (
    <form onSubmit={handleSubmit} className="col-span-2 flex items-center gap-2">
      <select
        aria-label={t('catalogCurrency')}
        value={currencyInput}
        onChange={(e) => setCurrencyInput(e.target.value)}
        className={`${listFilterSelectClass} shrink-0`}
      >
        {SUPPORTED_CURRENCIES.map((code) => (
          <option key={code} value={code}>
            {currencySymbol(code, currentIntlLocale())}
          </option>
        ))}
      </select>
      <GroupedAmountInput
        value={minInput}
        onValueChange={setMinInput}
        placeholder={t('catalogMinPrice')}
        aria-label={t('catalogMinPrice')}
        className={inputClass}
      />
      <span aria-hidden="true" className="text-brand-500">
        –
      </span>
      <GroupedAmountInput
        value={maxInput}
        onValueChange={setMaxInput}
        placeholder={t('catalogMaxPrice')}
        aria-label={t('catalogMaxPrice')}
        className={inputClass}
      />
      {changed && (
        <button
          type="submit"
          className="h-11 shrink-0 cursor-pointer rounded-lg bg-brand-900 px-4 text-sm font-medium text-brand-50 hover:bg-brand-800"
        >
          {t('catalogPriceApply')}
        </button>
      )}
    </form>
  );
}

function CatalogCard({ artwork }: { artwork: ApiCatalogArtwork }) {
  const { t } = useTranslation();
  const money = (amount: number, currency: string, maximumFractionDigits?: number) =>
    new Intl.NumberFormat(currentIntlLocale(), { style: 'currency', currency, maximumFractionDigits }).format(
      amount / 100,
    );
  return (
    <li>
      <Link to={artworkPagePath(artwork.id)} state={{ fromCatalog: true }} className="group block">
        {/* The whole work, never cropped — its proportions are part of it. */}
        <div className="relative flex aspect-[4/5] items-center justify-center overflow-hidden rounded-lg bg-brand-100 p-4 sm:p-6">
          <img
            src={sizedImageUrl(artwork.imageUrl, 480)}
            srcSet={imageSrcSet(artwork.imageUrl)}
            sizes="(min-width: 1280px) 280px, (min-width: 768px) 30vw, 45vw"
            alt={artwork.title}
            loading="lazy"
            decoding="async"
            className="max-h-full max-w-full object-contain shadow-md transition-transform duration-300 motion-safe:group-hover:scale-[1.03]"
          />
          {(artwork.hasApprovedOffer || artwork.exhibition) && (
            <span className="absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-brand-50/95 px-2.5 py-1 text-xs font-medium text-brand-900 shadow-sm">
              {artwork.hasApprovedOffer && <span aria-hidden="true" className="h-2 w-2 rounded-full bg-red-600" />}
              {t(artwork.hasApprovedOffer ? 'statusSold' : 'catalogOnShow')}
            </span>
          )}
        </div>
        <p className="mt-3 truncate text-sm text-brand-600">{artwork.artistDisplayName}</p>
        <p className="truncate font-display text-lg leading-snug text-brand-950 group-hover:underline group-hover:underline-offset-4">
          {artwork.title}
        </p>
        <p className="truncate text-sm tabular-nums text-brand-600">
          {t('artworkDetailDimensions', { height: artwork.heightCm, width: artwork.widthCm })}
        </p>
        <p className="mt-1 text-base font-semibold tabular-nums text-brand-950">
          {money(artwork.priceAmount, artwork.currency)}
        </p>
        {artwork.approxTryAmount != null && (
          <p className="text-sm tabular-nums text-brand-600">≈ {money(artwork.approxTryAmount, 'TRY', 0)}</p>
        )}
      </Link>
    </li>
  );
}
