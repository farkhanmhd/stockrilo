import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ScrollArea, ScrollBar } from "../ui/scroll-area";
import { DataTableBody } from "./data-table-body";
import { DataTableHeader } from "./data-table-header";
import { useDataTable } from "./table-context";

interface GridProps {
  children?: ReactNode;
  className?: string;
  emptyMessage?: string;
}
export function DataTableGrid({
  children,
  className,
  emptyMessage,
}: GridProps) {
  const { gridTemplateColumns } = useDataTable();
  return (
    <ScrollArea
      className={cn(
        "bg-background @container relative w-full min-w-0 rounded-xl border",
        className
      )}
      data-slot="data-table-grid"
    >
      <table
        className="grid w-max min-w-full text-sm"
        style={{ gridTemplateColumns }}
      >
        {children ?? (
          <>
            <DataTableHeader />
            <DataTableBody emptyMessage={emptyMessage} />
          </>
        )}
      </table>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  );
}
