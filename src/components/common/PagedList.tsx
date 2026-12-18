import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import GenericTable, { type GenericTableColumn, type GenericTableExpandable } from './GenericTable';
import Pagination from './Pagination';
import SearchField, { listFilterSelectClass } from './SearchField';
import type { Paginated } from '../../lib/api/paged';
import type { ListFilters, PagedListState } from '../../lib/usePagedListState';

export interface PagedListFilter<F extends ListFilters> {
  key: keyof F & string;
  label: string;
  /** The "all" choice (no filter) is added automatically as the first option. */
  options: { value: NonNullable<F[keyof F]>; label: string }[];
}

interface PagedListProps<T, F extends ListFilters> {
  list: PagedListState<F>;
  query: { data?: Paginated<T>; isLoading: boolean; isFetching: boolean };
  searchPlaceholder: string;
  filters?: PagedListFilter<F>[];
  columns: GenericTableColumn<T>[];
  getRowKey: (row: T) => string;
  /** Shown when the list is empty without any search/filter. */
  emptyMessage: string;
  expandable?: GenericTableExpandable<T>;
  onRowClick?: (row: T) => void;
  getRowClassName?: (row: T) => string;
}

// The single toolbar + table + pagination shell for server-side paginated
// lists. State comes from usePagedListState, data from useApiGetPaged — a
// screen only declares its columns, search placeholder and filter options,
// so search/filter/paging behaviour is identical everywhere and lives in
// one place.
export default function PagedList<T, F extends ListFilters>({
  list,
  query,
  searchPlaceholder,
  filters = [],
  columns,
  getRowKey,
  emptyMessage,
  expandable,
  onRowClick,
  getRowClassName,
}: PagedListProps<T, F>) {
  const { t } = useTranslation();
  const { data, isLoading, isFetching } = query;
  // An action can empty the page being viewed (e.g. the last row stops
  // matching the filter) — step back to the last page that has rows.
  const { page, setPage } = list;
  useEffect(() => {
    if (data && data.page === page && page > 1 && data.items.length === 0) {
      setPage(Math.max(1, Math.ceil(data.total / data.pageSize)));
    }
  }, [data, page, setPage]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <SearchField
          value={list.searchInput}
          onChange={list.setSearchInput}
          placeholder={searchPlaceholder}
          status={isFetching && !isLoading ? t('listLoading') : data ? t('listResultCount', { count: data.total }) : undefined}
        />
        {/* Phone: the filters share one row under the search box, each an equal slice. */}
        {filters.length > 0 && (
          <div className="flex w-full gap-2 sm:w-auto">
            {filters.map((filter) => (
              <select
                key={filter.key}
                aria-label={filter.label}
                value={list.filters[filter.key] ?? ''}
                onChange={(e) => list.setFilter(filter.key, (e.target.value || undefined) as F[typeof filter.key])}
                className={`${listFilterSelectClass} flex-1 sm:flex-none`}
              >
                <option value="">{t('listFilterAll', { label: filter.label })}</option>
                {filter.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ))}
          </div>
        )}
      </div>

      <GenericTable
        columns={columns}
        data={data?.items}
        getRowKey={getRowKey}
        isLoading={isLoading}
        emptyMessage={list.isFiltered ? t('listNoResults') : emptyMessage}
        expandable={expandable}
        onRowClick={onRowClick}
        getRowClassName={getRowClassName}
      />

      {data && (
        <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={list.setPage} />
      )}
    </div>
  );
}
