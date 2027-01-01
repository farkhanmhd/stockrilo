import { useId } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useDataTable } from "./table-context";

interface DataTableSkeletonProps {
  className?: string;
  rowCount?: number;
}
export function DataTableSkeleton({
  className,
  rowCount = 20,
}: DataTableSkeletonProps) {
  const baseId = useId();
  const { columnIds, isLoading } = useDataTable();
  if (!isLoading) {
    return null;
  }
  const rows = Array.from(
    { length: rowCount },
    (_, index) => `${baseId}-row-${index}`
  );
  return rows.map((key) => (
    <tr
      className={cn(
        "col-span-full grid grid-cols-subgrid border-b last:border-0",
        className
      )}
      data-slot="data-table-skeleton-row"
      key={key}
    >
      {columnIds.map((id) => (
        <td className="px-4 py-3" data-slot="data-table-skeleton-cell" key={id}>
          <Skeleton className="h-5 w-3/4" />
        </td>
      ))}
    </tr>
  ));
}
