import { Fragment, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDownIcon } from '../layout/icons';

export interface GenericTableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  headerClassName?: string;
  cellClassName?: string;
}

// Opt-in per-row expansion (accordion-style, but living inside the table
// itself — a toggle column + a full-width sub-row — instead of a table
// nested inside a separate accordion list). Whether more than one row can
// be expanded at once is entirely up to the caller's `isExpanded`/`onToggle`
// (e.g. ExhibitionStatsList.tsx keeps a single `expandedId`, so opening one
// row closes the previous one).
//
// The whole row toggles on click. Interactive controls inside a cell (an
// edit/delete button, a link, an inline input) must call
// e.stopPropagation() in their own onClick, or the click also toggles the
// row — see OrganizationList.tsx's edit button.
export interface GenericTableExpandable<T> {
  isExpanded: (row: T) => boolean;
  onToggle: (row: T) => void;
  renderExpanded: (row: T) => ReactNode;
}

// A cell as one line of a row card (below `md`).
const mobileCellClassName =
  'max-md:flex max-md:max-w-none max-md:items-center max-md:justify-between max-md:gap-3 max-md:border-b max-md:border-dashed max-md:border-brand-200 max-md:py-2.5 ' +
  'max-md:before:shrink-0 max-md:before:text-left max-md:before:text-xs max-md:before:font-semibold max-md:before:uppercase max-md:before:tracking-wide max-md:before:text-brand-600 max-md:before:content-[attr(data-label)]';

interface GenericTableProps<T> {
  columns: GenericTableColumn<T>[];
  data: T[] | undefined;
  getRowKey: (row: T) => string;
  isLoading?: boolean;
  emptyMessage: string;
  expandable?: GenericTableExpandable<T>;
  /** Makes the whole row a link-like target (pointer cursor + hover tint) —
   * e.g. OrganizationList.tsx opens the organization's detail page. Same
   * rule as `expandable`: buttons inside a cell must stopPropagation. Not
   * combined with `expandable` (expansion wins if both are given). */
  onRowClick?: (row: T) => void;
  /** Extra classes appended to a row's <tr> — e.g. ExhibitionList.tsx dims soft-deleted rows behind its "Kaldırılan sergileri göster" toggle. */
  getRowClassName?: (row: T) => string;
}

// Shared read/write table shell for panel screens (curator/artist/superadmin
// dashboards) — columns own their own cell rendering (badges, inline forms,
// buttons, ...) via `render`, this component only owns the table chrome
// (borders, header style, empty/loading state, optional row expansion).
// Below `md` there is no sideways scrolling: the header row is hidden and every
// row becomes a card, one "column header — value" line per cell.
// OrgOfferTable.tsx is the first consumer; other panel tables migrate to
// this incrementally, not in one pass.
export default function GenericTable<T>({ columns, data, getRowKey, isLoading, emptyMessage, expandable, onRowClick, getRowClassName }: GenericTableProps<T>) {
  const { t } = useTranslation();
  if (isLoading) return null;

  if (!data || data.length === 0) {
    return <p className="text-sm text-brand-200">{emptyMessage}</p>;
  }

  const columnCount = columns.length + (expandable ? 1 : 0);

  return (
    // Outer wrapper has no `overflow` of its own, so it keeps flexbox's
    // "automatic minimum size" content protection inside PanelLayout's
    // flex-column sections — an item with overflow: visible is never shrunk
    // below its content height.
    //
    // The inner div needs overflow-x-auto for narrow viewports, but plain
    // overflow-x-auto (leaving overflow-y unset) makes the browser compute
    // overflow-y as auto too (CSS spec: one non-visible axis forces the
    // other off 'visible'). That turned this div into a real *scroll*
    // container — and action-column Tooltip.tsx labels are
    // position:absolute + top-full, so on the table's last row that label
    // pokes a few px below the table's own bottom edge even while invisible
    // (opacity-0). An absolutely positioned descendant still counts toward
    // its nearest scrolling ancestor's scrollHeight, so that invisible
    // sliver alone made this div "need" scrolling — confirmed by measuring
    // scrollHeight > clientHeight by exactly the tooltip's own height.
    // overflow-y-clip keeps the horizontal auto-scroll but never creates a
    // vertical scroll container in the first place, so there's nothing for
    // that phantom sliver to trigger. Action-button tooltips inside table
    // rows use Tooltip's placement="top" (see ArtworkList/ExhibitionList's
    // ActionButton) specifically so they never poke past this box's bottom
    // edge in the first place — no reserved padding needed here.
    <div className="w-full">
      <div className="w-full rounded-lg md:overflow-x-auto md:overflow-y-clip md:bg-brand-50 md:shadow-sm">
        <table className="w-full text-left text-sm max-md:block">
          <thead className="max-md:hidden">
            <tr className="border-b border-brand-200 text-xs uppercase tracking-wide text-brand-600">
              {expandable && <th className="w-10 px-4 py-3" aria-hidden="true" />}
              {columns.map((column) => (
                <th key={column.key} className={`px-4 py-3 font-medium ${column.headerClassName ?? ''}`}>
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="max-md:block">
            {data.map((row) => {
              const rowKey = getRowKey(row);
              const isExpanded = expandable?.isExpanded(row) ?? false;
              const handleRowClick = expandable ? () => expandable.onToggle(row) : onRowClick ? () => onRowClick(row) : undefined;

              return (
                <Fragment key={rowKey}>
                  <tr
                    // :where() keeps the card's background weaker than a row tint from getRowClassName.
                    className={`md:border-b md:border-brand-100 md:last:border-0 max-md:flex max-md:flex-col max-md:border max-md:border-brand-200 max-md:px-4 max-md:py-1 max-md:shadow-sm max-md:[:where(&)]:bg-brand-50 ${
                      isExpanded ? 'max-md:rounded-t-lg max-md:border-b-0' : 'max-md:mb-3 max-md:rounded-lg'
                    } ${handleRowClick ? 'cursor-pointer hover:bg-brand-100/60' : ''} ${getRowClassName?.(row) ?? ''}`}
                    onClick={handleRowClick}
                  >
                    {expandable && (
                      <td className="text-brand-500 max-md:order-last max-md:flex max-md:justify-center max-md:py-2 md:px-4 md:py-3">
                        {/* A real button so the row is keyboard/screen-reader operable;
                            stopPropagation keeps the row's own onClick from toggling it back. */}
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          aria-label={t(isExpanded ? 'tableRowCollapse' : 'tableRowExpand')}
                          onClick={(e) => {
                            e.stopPropagation();
                            expandable.onToggle(row);
                          }}
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-brand-500 hover:text-brand-800"
                        >
                          <ChevronDownIcon
                            className={`h-4 w-4 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                          />
                        </button>
                      </td>
                    )}
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        data-label={column.header}
                        className={`md:px-4 md:py-3 ${column.cellClassName ?? ''} ${mobileCellClassName} ${
                          expandable ? '' : 'max-md:last:border-b-0'
                        }`}
                      >
                        {/* One box, so a cell rendering several elements stays a single value next to its label. */}
                        <div className="max-md:min-w-0 max-md:text-right max-md:[overflow-wrap:anywhere]">{column.render(row)}</div>
                      </td>
                    ))}
                  </tr>
                  {expandable && isExpanded && (
                    <tr className="md:border-b md:border-brand-100 md:last:border-0 max-md:mb-3 max-md:block max-md:overflow-hidden max-md:rounded-b-lg max-md:border max-md:border-t-0 max-md:border-brand-200 max-md:bg-brand-50">
                      <td colSpan={columnCount} className="bg-brand-100/50 px-4 py-3 max-md:block max-md:px-3">
                        {expandable.renderExpanded(row)}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
