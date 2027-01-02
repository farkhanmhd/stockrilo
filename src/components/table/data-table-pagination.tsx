import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { DataTableRowLimit } from "./data-table-row-limit";
import { useDataTable } from "./table-context";

interface PaginationProps {
  variant?: "default" | "compact";
}
export function DataTablePagination(props: PaginationProps) {
  const {
    controlsDisabled,
    table,
    page,
    manualPagination,
    searchQuery,
    onSearchQueryChange,
  } = useDataTable();
  const { t } = useTranslation();
  const total = Math.max(1, table.getPageCount());
  const goToPage = useCallback(
    (target: number) => {
      onSearchQueryChange?.({
        query: searchQuery?.query ?? "",
        page: target,
        limit: page.pageSize,
      });
    },
    [onSearchQueryChange, searchQuery?.query, page.pageSize]
  );
  const firstPage = useCallback(() => goToPage(1), [goToPage]);
  const previousPage = useCallback(
    () => goToPage(page.pageIndex),
    [goToPage, page.pageIndex]
  );
  const nextPage = useCallback(
    () => goToPage(page.pageIndex + 2),
    [goToPage, page.pageIndex]
  );
  const lastPage = useCallback(() => goToPage(total), [goToPage, total]);
  const compact = props.variant === "compact";
  const buttonVariant = compact ? "secondary" : "outline";
  const previous = table.getCanPreviousPage();
  const next = table.getCanNextPage();
  return (
    <div
      className={
        compact
          ? "flex flex-wrap items-center gap-x-1 gap-y-2"
          : "flex items-center gap-2"
      }
      data-slot="data-table-pagination"
    >
      <span
        aria-live="polite"
        className={
          compact ? "sr-only" : "text-muted-foreground text-sm tabular-nums"
        }
      >
        {t("components.dataTable.page", { current: page.pageIndex + 1, total })}
      </span>
      {compact ? <DataTableRowLimit variant="compact" /> : null}
      <div className={compact ? "flex items-center gap-1" : "contents"}>
        <Button
          aria-label={t("components.dataTable.first")}
          className="hidden md:flex"
          disabled={controlsDisabled || !previous}
          onClick={manualPagination ? firstPage : table.firstPage}
          size="icon"
          type="button"
          variant={buttonVariant}
        >
          <HugeiconsIcon icon={ChevronsLeft} strokeWidth={2} />
        </Button>
        <Button
          aria-label={t("components.dataTable.previous")}
          disabled={controlsDisabled || !previous}
          onClick={manualPagination ? previousPage : table.previousPage}
          size="icon"
          type="button"
          variant={buttonVariant}
        >
          <HugeiconsIcon icon={ChevronLeft} strokeWidth={2} />
        </Button>
        <Button
          aria-label={t("components.dataTable.next")}
          disabled={controlsDisabled || !next}
          onClick={manualPagination ? nextPage : table.nextPage}
          size="icon"
          type="button"
          variant={buttonVariant}
        >
          <HugeiconsIcon icon={ChevronRight} strokeWidth={2} />
        </Button>
        <Button
          aria-label={t("components.dataTable.last")}
          className="hidden md:flex"
          disabled={controlsDisabled || !next}
          onClick={manualPagination ? lastPage : table.lastPage}
          size="icon"
          type="button"
          variant={buttonVariant}
        >
          <HugeiconsIcon icon={ChevronsRight} strokeWidth={2} />
        </Button>
      </div>
    </div>
  );
}
