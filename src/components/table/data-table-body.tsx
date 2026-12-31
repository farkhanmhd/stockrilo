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
  const { isLoading } = useDataTable();
  return (
    <tbody aria-busy={isLoading}>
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
