import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { useDataTable } from "./table-context";

interface DataTableEmptyProps {
  className?: string;
  message?: string;
}

export function DataTableEmpty({ className, message }: DataTableEmptyProps) {
  const { t } = useTranslation();
  const { isLoading, rows, columnIds } = useDataTable();
  if (isLoading || rows.length > 0) {
    return null;
  }
  return (
    <tr className="col-span-full grid grid-cols-subgrid">
      <td
        className={cn(
          "text-muted-foreground col-span-full flex h-24 items-center text-center",
          className
        )}
        colSpan={columnIds.length}
        data-slot="data-table-empty"
      >
        <output className="sticky left-0 w-[100cqw] shrink-0 px-4">
          {message ?? t("components.dataTable.empty")}
        </output>
      </td>
    </tr>
  );
}
