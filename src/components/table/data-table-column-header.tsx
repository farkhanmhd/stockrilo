import { ArrowDown, ArrowUp, ChevronsUpDown } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { Column, RowData } from "@tanstack/react-table";
import type { ReactNode } from "react";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  const { t } = useTranslation();
  const clearSort = useCallback(() => column.clearSorting(), [column]);
  const onSortAsc = useCallback(() => {
    column.toggleSorting(false);
  }, [column]);

  const onSortDesc = useCallback(() => {
    column.toggleSorting(true);
  }, [column]);

  if (!column.getCanSort()) {
    return (
      <div className={cn(className)} data-slot="data-table-column-header">
        {title}
      </div>
    );
  }

  const sortedState = column.getIsSorted();
  let sortIcon: ReactNode = (
    <HugeiconsIcon aria-hidden="true" icon={ChevronsUpDown} />
  );
  if (sortedState === "desc") {
    sortIcon = <HugeiconsIcon aria-hidden="true" icon={ArrowDown} />;
  } else if (sortedState === "asc") {
    sortIcon = <HugeiconsIcon aria-hidden="true" icon={ArrowUp} />;
  }

  return (
    <div
      className={cn("flex items-center gap-2", className)}
      data-slot="data-table-column-header"
      data-sortable
      data-sorted={sortedState || undefined}
    >
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              className="data-popup-open:bg-accent -ml-3 h-8"
              size="sm"
              type="button"
              variant="ghost"
            >
              <span>{title}</span>
              {sortIcon}
            </Button>
          }
        />
        <DropdownMenuContent align="start">
          <DropdownMenuItem onClick={onSortAsc}>
            <HugeiconsIcon aria-hidden="true" icon={ArrowUp} />
            {t("components.dataTable.ascending")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onSortDesc}>
            <HugeiconsIcon aria-hidden="true" icon={ArrowDown} />
            {t("components.dataTable.descending")}
          </DropdownMenuItem>
          {sortedState ? (
            <DropdownMenuItem onClick={clearSort}>
              <HugeiconsIcon aria-hidden="true" icon={ChevronsUpDown} />
              {t("components.dataTable.clearSort")}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
