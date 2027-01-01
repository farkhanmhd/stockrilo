import type { PaginationState, RowData, Table } from "@tanstack/react-table";
import type { ReactNode } from "react";
import { createContext, use } from "react";
import type { DataTableFeatures } from "./data-table-features";

export interface SearchQuery {
  limit: number;
  page: number;
  query: string;
}
export interface SearchProps {
  manualPagination?: boolean;
  onSearchQueryChange?: (query: SearchQuery) => void;
  searchQuery?: Partial<SearchQuery>;
}
interface TableContextState extends SearchProps {
  columnIds: string[];
  controlsDisabled: boolean;
  expandedRowIds: ReadonlySet<string>;
  gridTemplateColumns: string;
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
  toggleRowExpanded: (id: string) => void;
}
export const TableContext = createContext<TableContextState | null>(null);
export function useDataTable() {
  const context = use(TableContext);
  if (!context) {
    throw new Error("useDataTable requires DataTable.Root");
  }
  return context;
}
