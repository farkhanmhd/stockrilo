import type {
  ColumnDef,
  ReactTable,
  Row,
  RowData,
} from "@tanstack/react-table";
import { useTable } from "@tanstack/react-table";
import type { ReactNode } from "react";
import type { DataTableFeatures } from "./data-table-features";
import { features } from "./data-table-features";
import { HeaderRows } from "./data-table-header";
import { BodyRow } from "./data-table-rows";
import { TableContext } from "./table-context";

export interface DataTableRootProps<TData extends RowData> {
  children: ReactNode;
  columns: ColumnDef<DataTableFeatures, TData>[];
  data: TData[];
  getRowId?: (row: TData, index: number) => string;
  isLoading: boolean;
  onRowClick?: (row: Row<DataTableFeatures, TData>) => void;
}

export function DataTableRoot<TData extends RowData>({
  children,
  columns,
  data,
  isLoading,
  onRowClick,
  getRowId,
}: DataTableRootProps<TData>) {
  const table = useTable({
    columns,
    data,
    features,
    getRowId,
    autoResetPageIndex: true,
    globalFilterFn: "includesString",
  });
  return (
    <DataTableProvider
      isLoading={isLoading}
      onRowClick={onRowClick}
      table={table}
    >
      {children}
    </DataTableProvider>
  );
}

interface ProviderProps<TData extends RowData>
  extends Pick<
    DataTableRootProps<TData>,
    "children" | "isLoading" | "onRowClick"
  > {
  table: ReactTable<DataTableFeatures, TData>;
}

export function DataTableProvider<TData extends RowData>({
  children,
  table,
  isLoading,
  onRowClick,
}: ProviderProps<TData>) {
  const { rows } = table.getRowModel();
  const value = {
    columnIds: table.getVisibleLeafColumns().map((column) => column.id),
    isLoading,
    headers: <HeaderRows table={table} />,
    rows: rows.map((row) => (
      <BodyRow key={row.id} onRowClick={onRowClick} row={row} />
    )),
    table,
    page: table.state.pagination,
  };
  return <TableContext value={value}>{children}</TableContext>;
}
