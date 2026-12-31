import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDataTable } from "./table-context";
export function DataTableRowLimit() {
  const { t } = useTranslation();
  const { table, page } = useDataTable();
  const onLimitChange = useCallback(
    (value: number | null) => {
      if (value !== null) {
        table.setPageSize(value);
        table.firstPage();
      }
    },
    [table]
  );
  return (
    <div className="flex items-center gap-2">
      <span className="text-muted-foreground hidden text-sm sm:inline">
        {t("components.dataTable.limit")}
      </span>
      <Select onValueChange={onLimitChange} value={page.pageSize}>
        <SelectTrigger aria-label={t("components.dataTable.limit")}>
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
