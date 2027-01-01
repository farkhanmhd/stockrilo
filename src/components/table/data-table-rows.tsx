import type { Row, RowData } from "@tanstack/react-table";
import { flexRender } from "@tanstack/react-table";
import { useCallback, useId } from "react";
import type { DataTableFeatures } from "./data-table-features";
import { useDataTable } from "./table-context";

interface RowProps<TData extends RowData> {
  onRowClick?: (row: Row<DataTableFeatures, TData>) => void;
  renderSubRow?: (row: Row<DataTableFeatures, TData>) => React.ReactNode;
  row: Row<DataTableFeatures, TData>;
}
export function BodyRow<TData extends RowData>({
  row,
  onRowClick,
  renderSubRow,
}: RowProps<TData>) {
  const rowLabel = useId();
  const { expandedRowIds } = useDataTable();
  const handleClick = useCallback(() => onRowClick?.(row), [row, onRowClick]);
  const cells = row.getVisibleCells();
  return (
    <>
      <tr
        className="data-[state=selected]:bg-muted hover:bg-muted/50 relative col-span-full grid grid-cols-subgrid border-b transition-colors last:border-0"
        data-clickable={onRowClick ? true : undefined}
        data-row-id={row.id}
        data-slot="data-table-row"
        data-state={row.getIsSelected() ? "selected" : undefined}
        id={rowLabel}
      >
        {cells.map((cell) => {
          const Cell = cell.column.columnDef.meta?.rowHeader ? "th" : "td";
          const content = flexRender(
            cell.column.columnDef.cell,
            cell.getContext()
          );
          return (
            <Cell
              className="min-w-0 content-center px-4 py-2 text-left whitespace-nowrap [&_:is(button:not([data-row-action]),a,input,select,textarea,[role=checkbox],[data-prevent-row-click])]:relative [&_:is(button:not([data-row-action]),a,input,select,textarea,[role=checkbox],[data-prevent-row-click])]:z-10"
              data-column-id={cell.column.id}
              data-slot="data-table-cell"
              key={cell.id}
              scope={Cell === "th" ? "row" : undefined}
            >
              {onRowClick && cell === cells[0] ? (
                <button
                  aria-labelledby={rowLabel}
                  className="focus-visible:ring-ring absolute inset-0 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset"
                  data-row-action=""
                  onClick={handleClick}
                  type="button"
                />
              ) : null}
              {content}
            </Cell>
          );
        })}
      </tr>
      {renderSubRow && expandedRowIds.has(row.id) ? (
        <tr
          className="bg-muted/30 col-span-full grid grid-cols-subgrid border-b"
          data-slot="data-table-sub-row"
        >
          <td className="col-span-full px-6 py-3" colSpan={cells.length}>
            {renderSubRow(row)}
          </td>
        </tr>
      ) : null}
    </>
  );
}
export function DataTableRows() {
  const { isLoading, rows } = useDataTable();
  return isLoading ? null : rows;
}
