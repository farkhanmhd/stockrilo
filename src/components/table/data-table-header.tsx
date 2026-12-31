import type { ReactTable, RowData } from "@tanstack/react-table";
import { flexRender } from "@tanstack/react-table";
import { cn } from "@/lib/utils";
import { DataTableColumnHeader } from "./data-table-column-header";
import type { DataTableFeatures } from "./data-table-features";
import { useDataTable } from "./table-context";

function ariaSort(order: false | "asc" | "desc") {
  if (!order) {
    return;
  }
  return order === "asc" ? "ascending" : "descending";
}
export function HeaderRows<TData extends RowData>({
  table,
}: {
  table: ReactTable<DataTableFeatures, TData>;
}) {
  return table.getHeaderGroups().map((group) => (
    <tr key={group.id}>
      {group.headers.map((header) => {
        if (header.isPlaceholder) {
          return <th colSpan={header.colSpan} key={header.id} />;
        }
        const title = header.column.columnDef.header;
        const label =
          typeof title === "string" ? (
            <DataTableColumnHeader column={header.column} title={title} />
          ) : (
            flexRender(title, header.getContext())
          );
        return (
          <th
            aria-sort={ariaSort(header.column.getIsSorted())}
            className="h-11 px-4 text-left font-medium whitespace-nowrap"
            colSpan={header.colSpan}
            key={header.id}
            scope="col"
          >
            {label}
          </th>
        );
      })}
    </tr>
  ));
}
export function DataTableHeader({ className }: { className?: string }) {
  const { headers } = useDataTable();
  return (
    <thead className={cn("text-muted-foreground border-b", className)}>
      {headers}
    </thead>
  );
}
