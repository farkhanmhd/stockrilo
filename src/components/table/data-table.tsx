import type { RowData } from "@tanstack/react-table";
import { DataTableRoot } from "./context";
import { DataTableBody } from "./data-table-body";
import { DataTableColumnHeader } from "./data-table-column-header";
import { DataTableEmpty } from "./data-table-empty";
import { DataTableGrid } from "./data-table-grid";
import { DataTableHeader } from "./data-table-header";
import { DataTablePagination } from "./data-table-pagination";
import { DataTableRowLimit } from "./data-table-row-limit";
import { DataTableRows } from "./data-table-rows";
import { DataTableSearch } from "./data-table-search";
import { DataTableSkeleton } from "./data-table-skeleton";
import { DataTableToolbar } from "./data-table-toolbar";

export function DataTable<TData extends RowData>(
  props: React.ComponentProps<typeof DataTableRoot<TData>>
) {
  return <DataTableRoot {...props} />;
}

DataTable.Root = DataTableRoot;
DataTable.Toolbar = DataTableToolbar;
DataTable.Search = DataTableSearch;
DataTable.Pagination = DataTablePagination;
DataTable.RowLimit = DataTableRowLimit;
DataTable.Grid = DataTableGrid;
DataTable.Header = DataTableHeader;
DataTable.ColumnHeader = DataTableColumnHeader;
DataTable.Body = DataTableBody;
DataTable.Rows = DataTableRows;
DataTable.Skeleton = DataTableSkeleton;
DataTable.Empty = DataTableEmpty;
