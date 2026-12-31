import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useDataTable } from "./table-context";

export function DataTablePagination() {
  const { table, page } = useDataTable();
  const { t } = useTranslation();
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
          total: Math.max(1, table.getPageCount()),
        })}
      </span>
      <Button
        aria-label={t("components.dataTable.first")}
        className="hidden md:flex"
        disabled={!previous}
        onClick={table.firstPage}
        size="icon"
        type="button"
        variant="outline"
      >
        <HugeiconsIcon icon={ChevronsLeft} strokeWidth={2} />
      </Button>
      <Button
        aria-label={t("components.dataTable.previous")}
        disabled={!previous}
        onClick={table.previousPage}
        size="icon"
        type="button"
        variant="outline"
      >
        <HugeiconsIcon icon={ChevronLeft} strokeWidth={2} />
      </Button>
      <Button
        aria-label={t("components.dataTable.next")}
        disabled={!next}
        onClick={table.nextPage}
        size="icon"
        type="button"
        variant="outline"
      >
        <HugeiconsIcon icon={ChevronRight} strokeWidth={2} />
      </Button>
      <Button
        aria-label={t("components.dataTable.last")}
        className="hidden md:flex"
        disabled={!next}
        onClick={table.lastPage}
        size="icon"
        type="button"
        variant="outline"
      >
        <HugeiconsIcon icon={ChevronsRight} strokeWidth={2} />
      </Button>
    </div>
  );
}
