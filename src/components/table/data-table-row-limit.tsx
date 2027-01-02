import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDataTable } from "./table-context";
export function DataTableRowLimit({
  variant,
}: {
  variant?: "compact" | "default";
}) {
  const compact = variant === "compact";
  const { t } = useTranslation();
  const {
    controlsDisabled,
    table,
    page,
    manualPagination,
    searchQuery,
    onSearchQueryChange,
  } = useDataTable();
  const onLimitChange = useCallback(
    (value: number | null) => {
      if (value === null) {
        return;
      }
      if (manualPagination) {
        onSearchQueryChange?.({
          query: searchQuery?.query ?? "",
          page: 1,
          limit: value,
        });
      } else {
        table.setPageSize(value);
        table.firstPage();
      }
    },
    [table, manualPagination, searchQuery?.query, onSearchQueryChange]
  );
  return (
    <div className="flex items-center gap-2">
      {compact ? null : (
        <span className="text-muted-foreground hidden text-sm sm:inline">
          {t("components.dataTable.limit")}
        </span>
      )}
      <Select
        disabled={controlsDisabled}
        onValueChange={onLimitChange}
        value={page.pageSize}
      >
        <SelectTrigger
          aria-label={t("components.dataTable.limit")}
          className={compact ? buttonVariants({ variant: "secondary" }) : "h-8"}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="end">
          <SelectGroup>
            {[10, 20, 30, 40, 50, 100].map((pageSize) => (
              <SelectItem key={pageSize} value={pageSize}>
                {pageSize}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}
