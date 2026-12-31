import { Search } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ChangeEvent } from "react";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useDataTable } from "./table-context";

interface DataTableSearchProps {
  className?: string;
  placeholder?: string;
}

export function DataTableSearch({
  placeholder,
  className,
}: DataTableSearchProps) {
  const { t } = useTranslation();
  const { table } = useDataTable();
  const applySearch = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      table.setGlobalFilter(event.currentTarget.value.trim());
      table.firstPage();
    },
    [table]
  );
  const label = placeholder ?? t("components.dataTable.search");
  return (
    <div className={cn("relative w-full", className)}>
      <HugeiconsIcon
        aria-hidden="true"
        className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        icon={Search}
        strokeWidth={2}
      />
      <Input
        aria-label={label}
        className="border-border h-11 rounded-xl bg-transparent pl-9"
        onChange={applySearch}
        placeholder={label}
        type="search"
      />
    </div>
  );
}
