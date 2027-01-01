import type {
  ColumnDef,
  OnChangeFn,
  ReactTable,
  Row,
  RowData,
  RowSelectionState,
} from "@tanstack/react-table";
import { useTable } from "@tanstack/react-table";
import type { ReactNode } from "react";
import { useCallback, useState } from "react";
import type { DataTableFeatures } from "./data-table-features";
import { features } from "./data-table-features";
import { HeaderRows } from "./data-table-header";
import { BodyRow } from "./data-table-rows";
import type { SearchProps } from "./table-context";
import { TableContext } from "./table-context";

export interface DataTableRootProps<TData extends RowData> extends SearchProps {
  autoResetPageIndex?: boolean;
  children: ReactNode;
  columns: ColumnDef<DataTableFeatures, TData>[];
  data: TData[];
  getRowId?: (row: TData, index: number) => string;
  isLoading: boolean;
  onRowClick?: (row: Row<DataTableFeatures, TData>) => void;
  onRowSelectionChange?: OnChangeFn<RowSelectionState>;
  renderSubRow?: (row: Row<DataTableFeatures, TData>) => ReactNode;
  rowSelection?: RowSelectionState;
  total?: number;
}

export function DataTableRoot<TData extends RowData>({
  children,
  columns,
  data,
  getRowId,
  autoResetPageIndex = true,
  total,
  rowSelection,
  onRowSelectionChange,
  ...props
}: DataTableRootProps<TData>) {
  const table = useTable({
    columns,
    data,
    features,
    getRowId,
    autoResetPageIndex,
    manualFiltering: props.manualPagination,
    manualPagination: props.manualPagination,
    rowCount: props.manualPagination ? total : undefined,
    ...(onRowSelectionChange ? { onRowSelectionChange } : {}),
    state: {
      ...(rowSelection ? { rowSelection } : {}),
      ...(props.manualPagination
        ? {
            globalFilter: props.searchQuery?.query ?? "",
            pagination: {
              pageIndex: (props.searchQuery?.page ?? 1) - 1,
              pageSize: props.searchQuery?.limit ?? 50,
            },
          }
        : {}),
    },
    globalFilterFn: "includesString",
  });
  return (
    <DataTableProvider {...props} table={table}>
      {children}
    </DataTableProvider>
  );
}

interface ProviderProps<TData extends RowData>
  extends SearchProps,
    Pick<
      DataTableRootProps<TData>,
      "children" | "isLoading" | "onRowClick" | "renderSubRow"
    > {
  table: ReactTable<DataTableFeatures, TData>;
}

export function DataTableProvider<TData extends RowData>({
  children,
  table,
  isLoading,
  onRowClick,
  renderSubRow,
  manualPagination,
  searchQuery,
  onSearchQueryChange,
}: ProviderProps<TData>) {
  const { rows } = table.getRowModel();
  const [expandedRowIds, setExpanded] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  const toggleRowExpanded = useCallback((id: string) => {
    setExpanded((previous) => {
      const next = new Set(previous);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);
  const visible = table.getVisibleLeafColumns();
  const value = {
    controlsDisabled: Boolean(manualPagination && !onSearchQueryChange),
    gridTemplateColumns: visible
      .map(
        (column) => column.columnDef.meta?.width ?? "minmax(max-content, 1fr)"
      )
      .join(" "),
    expandedRowIds,
    toggleRowExpanded,
    manualPagination,
    searchQuery,
    onSearchQueryChange,
    columnIds: visible.map((column) => column.id),
    isLoading,
    headers: <HeaderRows table={table} />,
    rows: rows.map((row) => (
      <BodyRow
        key={row.id}
        onRowClick={onRowClick}
        renderSubRow={renderSubRow}
        row={row}
      />
    )),
    table,
    page: table.state.pagination,
  };
  return <TableContext value={value}>{children}</TableContext>;
}
