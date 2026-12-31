import { ArrowDown, ArrowUp, ChevronsUpDown } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { Column, RowData } from "@tanstack/react-table";
import { useCallback } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { DataTableFeatures } from "./data-table-features";

export interface DataTableColumnHeaderProps<TData extends RowData, TValue> {
  className?: string;
  column: Column<DataTableFeatures, TData, TValue>;
  title: string;
}

export function DataTableColumnHeader<TData extends RowData, TValue>({
  column,
  title,
  className,
}: DataTableColumnHeaderProps<TData, TValue>) {
  const sort = useCallback(() => column.toggleSorting(), [column]);
  if (!column.getCanSort()) {
    return <span className={className}>{title}</span>;
  }
  const order = column.getIsSorted();
  let icon = ChevronsUpDown;
  if (order === "asc") {
    icon = ArrowUp;
  } else if (order === "desc") {
    icon = ArrowDown;
  }
  return (
    <Button
      className={cn("-ml-3", className)}
      onClick={sort}
      size="sm"
      type="button"
      variant="ghost"
    >
      {title}
      <HugeiconsIcon aria-hidden="true" data-icon="inline-end" icon={icon} />
    </Button>
  );
}
