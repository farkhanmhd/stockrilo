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
    <tr
      className="col-span-full grid grid-cols-subgrid items-center"
      data-slot="data-table-header-row"
      key={group.id}
    >
      {group.headers.map((header) => {
        if (header.isPlaceholder) {
          return (
            <th
              colSpan={header.colSpan}
              key={header.id}
              style={{ gridColumn: `span ${header.colSpan}` }}
            />
          );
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
            className="flex h-10 items-center px-4 text-left font-medium whitespace-nowrap"
            colSpan={header.colSpan}
            data-column-id={header.column.id}
            data-slot="data-table-header-cell"
            key={header.id}
            scope="col"
            style={{ gridColumn: `span ${header.colSpan}` }}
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
    <thead
      className={cn(
        "bg-background text-muted-foreground sticky top-0 z-10 col-span-full grid grid-cols-subgrid border-b select-none",
        className
      )}
      data-slot="data-table-header"
    >
      {headers}
    </thead>
  );
}
