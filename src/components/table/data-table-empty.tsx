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
    <tr>
      <td
        className={cn("text-muted-foreground h-24 text-center", className)}
        colSpan={columnIds.length}
      >
        {message ?? t("components.dataTable.empty")}
      </td>
    </tr>
  );
}
