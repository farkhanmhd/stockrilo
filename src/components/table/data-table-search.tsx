import { Search } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ChangeEvent } from "react";
import { useCallback, useEffect, useEffectEvent, useState } from "react";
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
  const {
    controlsDisabled,
    table,
    page,
    manualPagination,
    searchQuery,
    onSearchQueryChange,
  } = useDataTable();
  const currentQuery = searchQuery?.query ?? "";
  const [draft, setDraft] = useState(currentQuery);
  const [previousQuery, setPreviousQuery] = useState(currentQuery);
  if (currentQuery !== previousQuery) {
    setPreviousQuery(currentQuery);
    setDraft(currentQuery);
  }
  const submitSearch = useEffectEvent((query: string) => {
    onSearchQueryChange?.({ query, page: 1, limit: page.pageSize });
  });
  useEffect(() => {
    const query = draft.trim();
    if (!manualPagination || query === currentQuery) {
      return;
    }
    const timeout = window.setTimeout(() => submitSearch(query), 300);
    return () => window.clearTimeout(timeout);
  }, [manualPagination, currentQuery, draft]);
  const applySearch = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const query = event.currentTarget.value;
      setDraft(query);
      if (!manualPagination) {
        table.setGlobalFilter(query.trim());
        table.firstPage();
      }
    },
    [table, manualPagination]
  );
  const label = placeholder ?? t("components.dataTable.search");
  return (
    <div className={cn("relative w-full max-w-xs", className)}>
      <HugeiconsIcon
        aria-hidden="true"
        className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        icon={Search}
        strokeWidth={2}
      />
      <Input
        aria-label={label}
        className="pl-9"
        disabled={controlsDisabled}
        onChange={applySearch}
        placeholder={label}
        type="search"
        value={draft}
      />
    </div>
  );
}
