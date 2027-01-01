import type { ReactNode } from "react";
import { DataTableEmpty } from "./data-table-empty";
import { DataTableRows } from "./data-table-rows";
import { DataTableSkeleton } from "./data-table-skeleton";
import { useDataTable } from "./table-context";

interface BodyProps {
  children?: ReactNode;
  emptyMessage?: string;
}
export function DataTableBody({ children, emptyMessage }: BodyProps) {
  const { isLoading, rows } = useDataTable();
  return (
    <tbody
      aria-busy={isLoading}
      className="col-span-full grid grid-cols-subgrid content-start"
      data-empty={(!isLoading && rows.length === 0) || undefined}
      data-loading={isLoading || undefined}
      data-slot="data-table-body"
    >
      {children ?? (
        <>
          <DataTableSkeleton />
          <DataTableRows />
          <DataTableEmpty message={emptyMessage} />
        </>
      )}
    </tbody>
  );
}
