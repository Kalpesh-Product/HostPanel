import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import ListSearchInput from "./ListSearchInput";
import EmptyStateLink, { type EmptyStateAction } from "./EmptyStateLink";
import useIsMobile from "../../hooks/useIsMobile";

export type DataColumn<Row> = {
  key: string;
  header: string;
  render?: (row: Row, index: number) => ReactNode;
  className?: string;
};

const PAGE_SIZE_OPTIONS = [8, 15, 25];

/**
 * Shared list table for module pages: toolbar (search + filters + actions),
 * sticky action column, pagination, loading and empty states. Pages only pass
 * column definitions and the rows they already loaded. On phones and tablets each
 * row is a card: the first column is its heading and the rest are labelled details.
 */
const DataTable = <Row,>({
  columns,
  rows,
  rowKey,
  loading = false,
  emptyText = "No records found.",
  emptyIcon: EmptyIcon,
  emptyAction,
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search...",
  searchTourId,
  filters,
  toolbarActions,
  toolbarTourId,
  actions,
  compact = false,
  onRowClick,
  paginate = !compact,
  pageSize: initialPageSize = 8,
  tableTourId,
  rowActionsTourId,
  stickyFirstColumn = false,
}: {
  columns: DataColumn<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
  loading?: boolean;
  emptyText?: string;
  emptyIcon?: LucideIcon;
  /** Link to the module that fills this table. Not shown while searching. */
  emptyAction?: EmptyStateAction;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  /** Optional data-tour hook placed on the search input. */
  searchTourId?: string;
  filters?: ReactNode;
  toolbarActions?: ReactNode;
  toolbarTourId?: string;
  actions?: (row: Row, index: number) => ReactNode;
  compact?: boolean;
  onRowClick?: (row: Row) => void;
  paginate?: boolean;
  pageSize?: number;
  /** Optional data-tour hook placed on the <table> element itself. */
  tableTourId?: string;
  /** Optional guide target on the actions cell of each visible record. */
  rowActionsTourId?: string;
  /** Keeps the row identifier visible while wide tables scroll horizontally. */
  stickyFirstColumn?: boolean;
}) => {
  const showCards = useIsMobile();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  // Filtering or changing the page size starts again from the first page. Doing
  // it during render keeps it out of an effect and avoids a frame of stale rows.
  const signature = `${rows.length}:${searchValue ?? ""}:${pageSize}`;
  const [lastSignature, setLastSignature] = useState(signature);
  if (signature !== lastSignature) {
    setLastSignature(signature);
    setPage(1);
  }

  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleRows = paginate ? rows.slice((currentPage - 1) * pageSize, currentPage * pageSize) : rows;

  const firstRow = rows.length ? (currentPage - 1) * pageSize + 1 : 0;
  const lastRow = Math.min(currentPage * pageSize, rows.length);
  let firstPage = Math.max(1, currentPage - 2);
  const lastPage = Math.min(pageCount, firstPage + 4);
  firstPage = Math.max(1, lastPage - 4);
  const pageNumbers = Array.from({ length: lastPage - firstPage + 1 }, (_, index) => firstPage + index);

  const pageButtonClass = (active: boolean) =>
    `flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-[11px] font-pmedium transition ${
      active ? "bg-[#2563EB] text-white shadow-sm" : "bg-slate-100 text-slate-500 hover:bg-slate-200/70"
    }`;

  const emptyState = (
    <>
      {EmptyIcon ? <EmptyIcon className="mx-auto mb-3 text-slate-300" size={28} /> : null}
      <p className="text-[12px] font-pmedium text-slate-400">{emptyText}</p>
      {emptyAction && !searchValue?.trim() ? <EmptyStateLink {...emptyAction} /> : null}
    </>
  );

  return (
    <div
      className={`flex flex-col overflow-hidden bg-white/80 backdrop-blur-md ${
        compact ? "min-h-0" : "rounded-2xl lg:min-h-[500px] border border-slate-100 shadow-sm max-lg:rounded-none max-lg:border-0 max-lg:bg-transparent max-lg:shadow-none max-lg:backdrop-blur-none"
      }`}
    >
      {onSearchChange || filters || toolbarActions ? (
        <div className="flex flex-wrap items-center gap-2 border-slate-100/60 max-lg:p-0.5 lg:flex-nowrap lg:gap-3 lg:border-b lg:bg-slate-50/50 lg:p-5">
          {onSearchChange ? (
            <ListSearchInput
              value={searchValue ?? ""}
              onChange={onSearchChange}
              placeholder={searchPlaceholder}
              tourId={searchTourId}
            />
          ) : (
            <div className="hidden flex-1 lg:block" />
          )}
          <div data-tour={toolbarTourId} className="filter-row flex min-w-0 flex-wrap items-center gap-2 overflow-x-auto max-sm:w-full lg:flex-nowrap lg:justify-end">
            {filters ? (
              <div className="flex min-w-0 items-center gap-2 max-sm:w-full max-sm:overflow-x-auto max-sm:[scrollbar-width:none] max-sm:[&>*]:shrink-0 sm:contents">
                {filters}
              </div>
            ) : null}
            {toolbarActions ? (
              <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:[&>*]:grow max-sm:[&>.flex]:flex-wrap max-sm:[&>.flex>button]:grow max-sm:[&_button]:justify-center sm:contents">
                {toolbarActions}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {showCards ? (
        loading || !visibleRows.length ? (
          <div data-tour={tableTourId} className="px-5 py-16 text-center text-slate-400">
            {loading ? "Loading..." : emptyState}
          </div>
        ) : (
          <ul className={`grid gap-3 md:grid-cols-2 ${compact ? "p-3" : "py-3"}`}>
            {visibleRows.map((row, index) => (
              <li
                key={rowKey(row)}
                // Guides point at the first card because the whole list is taller than the screen.
                data-tour={index === 0 ? tableTourId : undefined}
                data-table-card
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`flex flex-col rounded-xl border border-slate-200 bg-white p-3.5 text-[12px] font-pmedium text-slate-600 shadow-sm ${onRowClick ? "cursor-pointer" : ""}`}
              >
                <dl className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-x-4 gap-y-3">
                  {columns.map((column, columnIndex) => (
                    <div
                      key={column.key}
                      className={`min-w-0 ${
                        columnIndex === 0
                          ? "col-span-full border-b border-slate-100 pb-3 text-[14px] text-slate-900"
                          : ""
                      }`}
                    >
                      <dt className="mb-1 text-[10px] uppercase tracking-wider text-slate-500">
                        {column.header}
                      </dt>
                      {/* Column classes carry colour and weight; the table-only sizing is reset. */}
                      <dd
                        className={`${column.className || ""} !w-auto !min-w-0 !max-w-none !whitespace-normal !text-left [overflow-wrap:anywhere]`}
                      >
                        {column.render ? column.render(row, index) : null}
                      </dd>
                    </div>
                  ))}
                </dl>
                {actions ? (
                  <div
                    data-tour={rowActionsTourId}
                    className="mt-auto flex flex-wrap items-center justify-end gap-2 pt-3"
                    onClick={onRowClick ? (event) => event.stopPropagation() : undefined}
                  >
                    {actions(row, index)}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )
      ) : (
      <div className="flex-1 overflow-x-auto">
        <table data-tour={tableTourId} className="w-full min-w-[900px] text-left">
          <thead className="border-b border-slate-100/60 bg-slate-50/50 text-[10px] font-pmedium uppercase tracking-widest text-slate-500">
            <tr>
              {columns.map((column, index) => (
                <th
                  key={column.key}
                  className={`whitespace-nowrap px-5 py-4 ${
                    stickyFirstColumn && index === 0
                      ? "sticky left-0 z-20 border-r border-slate-100 bg-slate-50 shadow-[6px_0_10px_-6px_rgba(15,23,42,0.18)]"
                      : ""
                  } ${column.className || ""}`}
                >
                  {column.header}
                </th>
              ))}
              {actions ? (
                <th className="sticky right-0 z-20 border-l border-slate-100 bg-slate-50 px-5 py-4 text-center shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.25)]">
                  Action
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100/60">
            {loading ? (
              <tr>
                <td
                  colSpan={columns.length + (actions ? 1 : 0)}
                  className="px-5 py-20 text-center text-slate-400"
                >
                  Loading...
                </td>
              </tr>
            ) : visibleRows.length ? (
              visibleRows.map((row, index) => (
                <tr
                  key={rowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`group transition-colors hover:bg-slate-50/50 ${onRowClick ? "cursor-pointer" : ""}`}
                >
                  {columns.map((column, columnIndex) => (
                    <td
                      key={column.key}
                      className={`whitespace-nowrap px-5 py-4 text-[12px] font-pmedium text-slate-600 ${
                        stickyFirstColumn && columnIndex === 0
                          ? "sticky left-0 z-10 border-r border-slate-100 bg-white shadow-[6px_0_10px_-6px_rgba(15,23,42,0.18)] group-hover:bg-slate-50"
                          : ""
                      } ${column.className || ""}`}
                    >
                      {column.render ? column.render(row, index) : null}
                    </td>
                  ))}
                  {actions ? (
                    <td
                      data-tour={rowActionsTourId}
                      className="sticky right-0 z-10 border-l border-slate-100 bg-white px-5 py-4 text-center shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.25)] group-hover:bg-slate-50"
                      onClick={onRowClick ? (event) => event.stopPropagation() : undefined}
                    >
                      <div className="flex items-center justify-center gap-1.5">{actions(row, index)}</div>
                    </td>
                  ) : null}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length + (actions ? 1 : 0)} className="px-5 py-20 text-center">
                  {emptyState}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      )}

      {paginate && rows.length > 0 ? (
        <div className="flex flex-col gap-3 border-t border-slate-100/70 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[10px] font-pmedium uppercase tracking-[0.08em] text-slate-500">
            Showing {firstRow}–{lastRow} of {rows.length}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={pageSize}
              onChange={(event) => setPageSize(Number(event.target.value))}
              aria-label="Rows per page"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-pmedium text-slate-600 outline-none focus:border-[#2563EB]"
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size} / page
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              aria-label="Previous page"
              className={`${pageButtonClass(false)} disabled:cursor-not-allowed disabled:opacity-40`}
            >
              <ChevronLeft size={14} />
            </button>
            {pageNumbers.map((pageNumber) => (
              <button
                key={pageNumber}
                type="button"
                onClick={() => setPage(pageNumber)}
                aria-label={`Page ${pageNumber}`}
                aria-current={pageNumber === currentPage ? "page" : undefined}
                className={pageButtonClass(pageNumber === currentPage)}
              >
                {pageNumber}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPage(Math.min(pageCount, currentPage + 1))}
              disabled={currentPage === pageCount}
              aria-label="Next page"
              className={`${pageButtonClass(false)} disabled:cursor-not-allowed disabled:opacity-40`}
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default DataTable;
