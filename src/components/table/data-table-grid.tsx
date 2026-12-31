import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { DataTableBody } from "./data-table-body";
import { DataTableHeader } from "./data-table-header";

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
  return (
    <div
      className={cn(
        "w-full min-w-0 overflow-x-auto rounded-xl border",
        className
      )}
      data-slot="data-table-grid"
    >
      <table className="w-full text-sm">
        {children ?? (
          <>
            <DataTableHeader />
            <DataTableBody emptyMessage={emptyMessage} />
          </>
        )}
      </table>
    </div>
  );
}
