import { useTranslation } from 'react-i18next';
import { CloseIcon, SearchIcon } from '../layout/icons';

// Filter selects shown next to a SearchField: same height, border and focus ring.
export const listFilterSelectClass =
  'h-11 min-w-0 cursor-pointer truncate rounded-lg border border-brand-200 bg-white px-2 text-sm sm:px-3 text-brand-900 shadow-sm outline-none transition-colors hover:border-brand-300 focus:border-brand-500 focus:ring-2 focus:ring-brand-200';

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** Shown inside the field, right side: result count or "loading" (announced politely). */
  status?: string;
}

/**
 * The one search box of every list: spans the row, magnifier on the left,
 * the result count and a clear button inside on the right. Used by
 * <PagedList> and by the lists that filter on the client.
 */
export default function SearchField({ value, onChange, placeholder, status }: SearchFieldProps) {
  const { t } = useTranslation();
  return (
    <div className="relative min-w-full flex-1 sm:min-w-64">
      <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-400" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && value) onChange('');
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-11 w-full rounded-lg border border-brand-200 bg-white pl-10 pr-36 text-sm text-brand-900 shadow-sm outline-none transition-colors placeholder:text-brand-400 hover:border-brand-300 focus:border-brand-500 focus:ring-2 focus:ring-brand-200 [&::-webkit-search-cancel-button]:hidden"
      />
      <div className="absolute inset-y-0 right-2 flex items-center gap-1">
        {status && (
          <span
            className="whitespace-nowrap rounded-full bg-brand-50 px-2.5 py-0.5 text-xs tabular-nums text-brand-600"
            aria-live="polite"
          >
            {status}
          </span>
        )}
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label={t('listSearchClear')}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-brand-400 transition-colors hover:bg-brand-100 hover:text-brand-800"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
