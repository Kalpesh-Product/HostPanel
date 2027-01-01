import { memo, useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type MutableRefObject } from "react";
import { AgGridReact } from "ag-grid-react";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-quartz.css";
import { Chip, MenuItem, TextField } from "@mui/material";
import MuiAside from "./MuiAside";
import PrimaryButton from "./PrimaryButton";
import SecondaryButton from "./SecondaryButton";
import { IoIosSearch } from "react-icons/io";
import { IoFilter } from "react-icons/io5";

interface ColumnDef {
  field: string;
  headerName?: string;
  [key: string]: any;
}

interface AgTableProps {
  data?: Array<Record<string, any>>;
  columns: ColumnDef[];
  dropdownColumns?: string[];
  paginationPageSize?: number;
  exportData?: boolean;
  hideFilter?: boolean;
  rowSelection?: "single" | "multiple" | undefined;
  search?: boolean;
  tableTitle?: string;
  handleClick?: () => void;
  buttonTitle?: string;
  tableHeight?: number;
  enableCheckbox?: boolean;
  getRowStyle?: (params: any) => any;
  checkAll?: boolean;
  disabled?: boolean;
  handleBatchAction?: (rows: Array<Record<string, any>>) => void;
  isRowSelectable?: (params: any) => boolean;
  batchButton?: string;
  hideTitle?: boolean;
  tableRef?: MutableRefObject<any> | null;
  onSelectionChange?: (rows: Array<Record<string, any>>) => void;
  loading?: boolean;
  searchColumn?: string;
  formatDate?: boolean;
  noRowsOverlayMessage?: string;
  dateColumn?: string;
  rowHeight?: number;
  components?: Record<string, unknown>;
  [key: string]: unknown;
}

const AgTableComponent = ({
  data = [],
  columns,
  dropdownColumns = [],
  paginationPageSize = 25,
  exportData,
  hideFilter,
  rowSelection,
  search,
  tableTitle,
  handleClick,
  buttonTitle,
  tableHeight = 400,
  enableCheckbox,
  getRowStyle,
  checkAll,
  disabled,
  handleBatchAction,
  isRowSelectable,
  batchButton,
  hideTitle,
  tableRef,
  onSelectionChange,
  loading,
}: AgTableProps) => {
  const [filteredData, setFilteredData] = useState(data);
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [appliedFilters, setAppliedFilters] = useState<Record<string, string>>({});
  const [isFilterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [selectedRows, setSelectedRows] = useState<Array<Record<string, any>>>([]);
  const gridRef = useRef<any>(null);

  useEffect(() => {
    setFilteredData(data || []);
  }, [data]);

  useEffect(() => {
    if (tableRef && gridRef.current) {
      tableRef.current = gridRef.current;
    }
  }, [gridRef, tableRef]);

  const defaultColDef = {
    resizable: true,
    sortable: true,
    autoHeight: true,
  };

  const columnOptions = useMemo(() => {
    const options: Record<string, Array<any>> = {};
    dropdownColumns.forEach((col) => {
      options[col] = [...new Set(data.map((row) => row[col]))];
    });
    return options;
  }, [data, dropdownColumns]);

  const handleSearch = (event: ChangeEvent<HTMLInputElement>) => {
    const query = event.target.value.toLowerCase();
    setSearchQuery(query);
    if (!query) {
      setFilteredData(data);
      return;
    }
    const filtered = data.filter((row) =>
      Object.values(row).some((value) =>
        value?.toString().toLowerCase().includes(query),
      ),
    );
    setFilteredData(filtered);
  };

  const handleFilterChange = (field: string, value: string) => {
    setFilters((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const applyFilters = () => {
    setAppliedFilters(filters);
    const filtered = data.filter((row) => {
      return Object.keys(filters).every((field) => {
        const filterValue = filters[field]?.toLowerCase();
        return (
          !filterValue ||
          row[field]?.toString().toLowerCase().includes(filterValue)
        );
      });
    });
    setFilteredData(filtered);
    setFilterDrawerOpen(false);
  };

  const clearFilters = () => {
    setFilters({});
    setAppliedFilters({});
    setSearchQuery("");
    setFilteredData(data);
  };

  const removeFilter = (field: string) => {
    setAppliedFilters((prev) => {
      const updatedFilters = { ...prev };
      delete updatedFilters[field];
      return updatedFilters;
    });
    setFilters((prev) => {
      const updatedFilters = { ...prev };
      delete updatedFilters[field];
      return updatedFilters;
    });
    applyFilters();
  };

  const handleSelectionChanged = useCallback(
    (params: any) => {
      const rows = params.api.getSelectedRows();
      setSelectedRows(rows);
      if (typeof onSelectionChange === "function") {
        onSelectionChange(rows);
      }
    },
    [onSelectionChange],
  );

  const handleActionClick = () => {
    if (handleBatchAction) {
      handleBatchAction(selectedRows);
    }
  };

  const modifiedColumns = useMemo(() => {
    if (!enableCheckbox) return columns;

    return [
      {
        field: "",
        headerCheckboxSelection: checkAll,
        checkboxSelection: true,
        width: 50,
        headerClass: "font-pmedium",
      },
      ...columns.map((column) => ({
        ...column,
        headerClass: column.headerClass || "font-pmedium",
      })),
    ];
  }, [columns, enableCheckbox, checkAll]);

  const showLoadingMessage = loading && (!filteredData || filteredData.length === 0);
  const noRowsMessage = showLoadingMessage ? "Loading Data" : "No Rows To Show";

  return (
    <div className="border-b-[1px] border-borderGray">
      <div className=" flex gap-4 items-center">
        <div
          className={`flex flex-wrap items-center gap-x-4 ${
            tableTitle
              ? "justify-between w-full items-center"
              : "justify-end w-full"
          } `}
        >
          {!hideTitle && (
            <div className="flex items-center justify-between pb-4">
              <span className="font-pmedium text-title text-primary uppercase">
                {tableTitle}
              </span>
            </div>
          )}
          <div className="flex items-center gap-4">
            {exportData ? (
              <PrimaryButton
                title={"Export"}
                handleSubmit={() => {
                  if (gridRef.current) {
                    gridRef.current.api.exportDataAsCsv({
                      fileName: `${tableTitle || "table-data"}.csv`,
                    });
                  }
                }}
              />
            ) : null}
            {buttonTitle ? (
              <PrimaryButton
                title={buttonTitle}
                handleSubmit={handleClick}
                disabled={disabled}
              />
            ) : null}
          </div>
        </div>
      </div>

      <hr className="my-2" />

      <div className={`flex ${search ? "justify-between" : "justify-end"} items-center gap-3 py-2`}>
        {search ? (
          <TextField
            label="Search"
            variant="outlined"
            size="small"
            value={searchQuery}
            onChange={handleSearch}
            placeholder="Search"
            InputProps={{
              startAdornment: <IoIosSearch size={20} style={{ marginRight: 8 }} />,
            }}
          />
        ) : null}
        <div className="flex items-center gap-4">
          {hideFilter ? null : (
            <div className="flex items-center gap-4">
              <div className="flex justify-end items-center w-full">
                <div
                  className="p-2 hover:bg-gray-200 cursor-pointer rounded-full border-[1px] border-borderGray"
                  onClick={() => setFilterDrawerOpen(true)}
                >
                  <IoFilter />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {Object.keys(appliedFilters).map((field) =>
          appliedFilters[field] ? (
            <Chip
              key={field}
              label={`${field}: ${appliedFilters[field]}`}
              onDelete={() => removeFilter(field)}
            />
          ) : null,
        )}
      </div>

      <MuiAside
        open={isFilterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        title="Advanced Filter"
      >
        {columns.map((column) =>
          dropdownColumns.includes(column.field) ? (
            <TextField
              key={column.field}
              label={column.headerName}
              variant="outlined"
              size="small"
              select
              fullWidth
              margin="normal"
              value={filters[column.field] || ""}
              onChange={(e) => handleFilterChange(column.field, e.target.value)}
            >
              <MenuItem value="">All</MenuItem>
              {columnOptions[column.field]?.map((option) => (
                <MenuItem key={option} value={option}>
                  {option}
                </MenuItem>
              ))}
            </TextField>
          ) : (
            <TextField
              key={column.field}
              label={column.headerName}
              variant="outlined"
              size="small"
              fullWidth
              margin="normal"
              onChange={(e) => handleFilterChange(column.field, e.target.value)}
            />
          ),
        )}
        <div className="flex items-center gap-4 justify-center py-4">
          <PrimaryButton title="Apply Filters" handleSubmit={applyFilters} />
          <SecondaryButton title="Clear Filters" handleSubmit={clearFilters} />
        </div>
      </MuiAside>

      <div className="w-full overflow-x-auto lg:overflow-x-visible">
        <div
          ref={tableRef}
          className="ag-theme-quartz border-none font-pregular min-w-[900px] lg:min-w-full"
          style={{ height: tableHeight }}
        >
          <AgGridReact
            {...({
              ref: gridRef,
              rowData: filteredData,
              columnDefs: modifiedColumns,
              defaultColDef,
              overlayNoRowsTemplate: `<span class="ag-overlay-loading-center">${noRowsMessage}</span>`,
              pagination: false,
              isRowSelectable,
              paginationPageSize,
              enableCellTextSelection: true,
              rowHeight: 50,
              rowSelection: enableCheckbox
                ? checkAll
                  ? "multiple"
                  : "single"
                : rowSelection,
              onSelectionChanged: handleSelectionChanged,
              getRowStyle,
              className: "font-pregular",
              rowBuffer: 20,
              cacheBlockSize: paginationPageSize,
              suppressRowVirtualization: false,
              suppressColumnVirtualisation: false,
            } as any)}
          />
        </div>
      </div>

      {batchButton ? (
        <div className="hidden">
          <PrimaryButton title={batchButton} handleSubmit={handleActionClick} />
        </div>
      ) : null}
    </div>
  );
};

AgTableComponent.displayName = "AgTable";

const AgTable = memo(AgTableComponent);

export default AgTable;
