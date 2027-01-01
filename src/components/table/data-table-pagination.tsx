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
import { useDataTable } from "./table-context";

export function DataTablePagination() {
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
  const previous = table.getCanPreviousPage();
  const next = table.getCanNextPage();
  return (
    <div className="flex items-center gap-2" data-slot="data-table-pagination">
      <span
        aria-live="polite"
        className="text-muted-foreground text-sm tabular-nums"
      >
        {t("components.dataTable.page", {
          current: page.pageIndex + 1,
          total,
        })}
      </span>
      <Button
        aria-label={t("components.dataTable.first")}
        className="hidden md:flex"
        disabled={controlsDisabled || !previous}
        onClick={manualPagination ? firstPage : table.firstPage}
        size="icon"
        type="button"
        variant="outline"
      >
        <HugeiconsIcon icon={ChevronsLeft} strokeWidth={2} />
      </Button>
      <Button
        aria-label={t("components.dataTable.previous")}
        disabled={controlsDisabled || !previous}
        onClick={manualPagination ? previousPage : table.previousPage}
        size="icon"
        type="button"
        variant="outline"
      >
        <HugeiconsIcon icon={ChevronLeft} strokeWidth={2} />
      </Button>
      <Button
        aria-label={t("components.dataTable.next")}
        disabled={controlsDisabled || !next}
        onClick={manualPagination ? nextPage : table.nextPage}
        size="icon"
        type="button"
        variant="outline"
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
        variant="outline"
      >
        <HugeiconsIcon icon={ChevronsRight} strokeWidth={2} />
      </Button>
    </div>
  );
}
