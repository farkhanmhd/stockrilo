import type { PaginationState, RowData, Table } from "@tanstack/react-table";
import type { ReactNode } from "react";
import { createContext, use } from "react";
import type { DataTableFeatures } from "./data-table-features";

interface TableContextState {
  columnIds: string[];
  headers: ReactNode;
  isLoading: boolean;
  page: PaginationState;
  rows: ReactNode[];
  table: Pick<
    Table<DataTableFeatures, RowData>,
    | "setGlobalFilter"
    | "setPageSize"
    | "firstPage"
    | "lastPage"
    | "previousPage"
    | "nextPage"
    | "getCanPreviousPage"
    | "getCanNextPage"
    | "getPageCount"
  >;
}
export const TableContext = createContext<TableContextState | null>(null);
export function useDataTable() {
  const context = use(TableContext);
  if (!context) {
    throw new Error("useDataTable requires DataTable.Root");
  }
  return context;
}
