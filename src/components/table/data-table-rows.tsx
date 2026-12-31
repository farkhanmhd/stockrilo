import type { Row, RowData } from "@tanstack/react-table";
import { flexRender } from "@tanstack/react-table";
import { useCallback } from "react";
import type { DataTableFeatures } from "./data-table-features";
import { useDataTable } from "./table-context";

interface RowProps<TData extends RowData> {
  onRowClick?: (row: Row<DataTableFeatures, TData>) => void;
  row: Row<DataTableFeatures, TData>;
}
export function BodyRow<TData extends RowData>({
  row,
  onRowClick,
}: RowProps<TData>) {
  const handleClick = useCallback(() => onRowClick?.(row), [row, onRowClick]);
  const cells = row.getVisibleCells();
  return (
    <tr className="hover:bg-muted/50 relative border-b last:border-0">
      {cells.map((cell) => {
        const content = flexRender(
          cell.column.columnDef.cell,
          cell.getContext()
        );
        return (
          <td className="px-4 py-3 whitespace-nowrap" key={cell.id}>
            {onRowClick && cell === cells[0] ? (
              <button
                className="focus-visible:after:ring-ring cursor-pointer text-left outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset"
                onClick={handleClick}
                type="button"
              >
                {content}
              </button>
            ) : (
              content
            )}
          </td>
        );
      })}
    </tr>
  );
}
export function DataTableRows() {
  const { isLoading, rows } = useDataTable();
  return isLoading ? null : rows;
}
