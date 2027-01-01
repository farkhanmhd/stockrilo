import type { ColumnDef } from "@tanstack/react-table";
import { useTable } from "@tanstack/react-table";
import type { ChangeEvent, PropsWithChildren } from "react";
import { createContext, use, useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { DataTableProvider } from "@/components/table/context";
import { DataTable } from "@/components/table/data-table";
import type { DataTableFeatures } from "@/components/table/data-table-features";
import { features } from "@/components/table/data-table-features";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { useInventory } from "@/modules/inventory/hooks/use-inventory";
import { getStockLevels } from "@/modules/inventory/hooks/use-inventory";
import type {
  InventoryItem,
  InventoryUnit,
} from "@/modules/inventory/inventory.client";
import { convertQuantity } from "@/modules/inventory/inventory.client";

type InventoryState = ReturnType<typeof useInventory>;
const statuses = ["all", "inStock", "lowStock", "outOfStock"] as const;
const variants = {
  inStock: "outline",
  lowStock: "secondary",
  outOfStock: "destructive",
} as const;

function useQuantity() {
  const { t, i18n } = useTranslation();
  const numbers = new Intl.NumberFormat(i18n.language, {
    maximumFractionDigits: 6,
  });
  function unitLabel(unit: InventoryUnit) {
    if (unit === "L" || unit === "ml" || unit === "kg" || unit === "g") {
      return unit;
    }
    return t(`pages.inventory.${unit}`);
  }
  return (item: InventoryItem, value: number) => {
    const { baseUnit, displayUnit } = item;
    const canonical = `${numbers.format(value)} ${unitLabel(baseUnit)}`;
    if (baseUnit === displayUnit) {
      return canonical;
    }
    const converted = convertQuantity(value, baseUnit, displayUnit);
    if (converted === null) {
      return canonical;
    }
    return (
      <>
        {numbers.format(converted)} {unitLabel(displayUnit)}
        <span className="text-muted-foreground block text-xs">{canonical}</span>
      </>
    );
  };
}

function useWorkspace(data: InventoryState) {
  const { items, slots, retry, ...snapshot } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<(typeof statuses)[number]>("all");
  const onSearch = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setSearch(event.target.value),
    []
  );
  const onStatus = useCallback(
    (value: (typeof statuses)[number] | null) => setStatus(value ?? "all"),
    []
  );

  const { rows, ...summary } = getStockLevels(items, slots, search, status);
  return {
    state: {
      ...snapshot,
      slots,
      rows,
      search,
      status,
      counts: { ...summary, movements: data.movements.length },
      hasStock: items.some((item) => item.kind !== "finishedGood"),
    },
    actions: { onSearch, onStatus, retry },
  };
}
const InventoryContext = createContext<ReturnType<typeof useWorkspace> | null>(
  null
);
function useWorkspaceContext() {
  const value = use(InventoryContext);
  if (!value) {
    throw new Error("Inventory requires Inventory.Root");
  }
  return value;
}
function Root({ children, data }: PropsWithChildren<{ data: InventoryState }>) {
  const value = useWorkspace(data);
  return (
    <InventoryContext value={value}>
      <div className="mx-auto flex max-w-6xl flex-col gap-5 py-4">
        {children}
      </div>
    </InventoryContext>
  );
}
function Filters() {
  const { t } = useTranslation();
  const {
    state: { search, status },
    actions: { onSearch, onStatus },
  } = useWorkspaceContext();
  const options = statuses.map((value) => ({
    value,
    label: t(`pages.inventory.${value}`),
  }));
  return (
    <div className="flex flex-wrap gap-2">
      <Input
        aria-label={t("pages.inventory.search")}
        className="min-w-full flex-1 sm:min-w-56"
        onChange={onSearch}
        placeholder={t("pages.inventory.search")}
        type="search"
        value={search}
      />
      <Select items={options} onValueChange={onStatus} value={status}>
        <SelectTrigger aria-label={t("pages.inventory.status")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="w-auto min-w-(--anchor-width)">
          <SelectGroup>
            {options.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}
type StockRow = ReturnType<typeof getStockLevels>["rows"][number];
function getRowId(item: StockRow) {
  return item.id;
}
function StockTable() {
  const {
    state: { rows, isLoading, isError, hasStock },
  } = useWorkspaceContext();
  const { t } = useTranslation();
  const quantity = useQuantity();
  const columns: ColumnDef<DataTableFeatures, StockRow>[] = [
    {
      accessorKey: "name",
      meta: { rowHeader: true },
      header: t("pages.inventory.item"),
      cell: ({ row }) => (
        <span className="block max-w-48 min-w-28 font-medium wrap-anywhere whitespace-normal">
          {row.original.name}
        </span>
      ),
    },
    {
      accessorKey: "quantityOnHand",
      header: t("pages.inventory.balance"),
      cell: ({ row }) => quantity(row.original, row.original.quantityOnHand),
    },
    {
      accessorKey: "minimumStock",
      header: t("pages.inventory.minimum"),
      cell: ({ row }) => quantity(row.original, row.original.minimumStock),
    },
    {
      accessorKey: "status",
      header: t("pages.inventory.status"),
      cell: ({ row }) => (
        <Badge variant={variants[row.original.status]}>
          {t(`pages.inventory.${row.original.status}`)}
        </Badge>
      ),
    },
    {
      accessorKey: "category",
      header: t("pages.inventory.category"),
      cell: ({ row }) => (
        <span className="block max-w-48 wrap-anywhere whitespace-normal">
          {row.original.category || "—"}
        </span>
      ),
    },
    {
      accessorKey: "slotName",
      header: t("pages.inventory.slot"),
      cell: ({ row }) => (
        <span className="block max-w-48 wrap-anywhere whitespace-normal">
          {row.original.slotName ?? "—"}
        </span>
      ),
    },
  ];
  const table = useTable({
    columns,
    data: rows,
    features,
    getRowId,
    manualPagination: true,
    enableSorting: false,
  });
  return (
    <DataTableProvider isLoading={isLoading} table={table}>
      <DataTable.Grid className="tabular-nums max-sm:[&_td]:px-2 max-sm:[&_th]:px-2">
        <caption className="sr-only">{t("pages.inventory.levels")}</caption>
        <DataTable.Header className="bg-muted" />
        <DataTable.Body>
          <DataTable.Skeleton />
          <DataTable.Rows />
          {isError ? null : (
            <DataTable.Empty
              message={t(
                hasStock ? "pages.inventory.noResults" : "pages.inventory.empty"
              )}
            />
          )}
        </DataTable.Body>
      </DataTable.Grid>
    </DataTableProvider>
  );
}
function Summary() {
  const { t } = useTranslation();
  const {
    state: { counts, isLoading, isError },
  } = useWorkspaceContext();
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {(["total", "lowStock", "outOfStock", "movements"] as const).map(
        (key) => (
          <Card
            className="bg-accent gap-1 rounded-2xl px-4 shadow-none"
            key={key}
            size="sm"
          >
            <span className="text-muted-foreground text-sm">
              {t(`pages.inventory.${key}`)}
            </span>
            {isLoading ? (
              <Skeleton className="h-8 w-12" />
            ) : (
              <strong className="text-2xl tabular-nums">
                {isError ? "—" : counts[key]}
              </strong>
            )}
          </Card>
        )
      )}
    </div>
  );
}
function ReadError() {
  const { t } = useTranslation();
  const {
    state: { isError },
    actions: { retry },
  } = useWorkspaceContext();
  if (!isError) {
    return null;
  }
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm" role="alert">
      {t("pages.inventory.loadError")}
      <Button onClick={retry} type="button" variant="outline">
        {t("pages.inventory.retry")}
      </Button>
    </div>
  );
}
function Navigation() {
  const { t } = useTranslation();
  return (
    <TabsList
      className="mb-2 w-full border-b group-data-horizontal/tabs:h-auto sm:w-fit"
      variant="line"
    >
      {(["levels", "history", "slots"] as const).map((key) => (
        <TabsTrigger
          className="h-auto px-2 py-2 whitespace-normal sm:flex-none sm:px-4"
          key={key}
          value={key}
        >
          {t(`pages.inventory.${key}`)}
        </TabsTrigger>
      ))}
    </TabsList>
  );
}
function History() {
  const { t, i18n } = useTranslation();
  const {
    state: { movements, isLoading, isError },
  } = useWorkspaceContext();
  return (
    <>
      <ul className="divide-y text-sm">
        {movements.map((move) => (
          <li
            className="flex justify-between gap-3 py-3 wrap-anywhere"
            key={move.id}
          >
            <span>{move.itemName}</span>
            <time dateTime={move.createdAt}>
              {new Date(move.createdAt).toLocaleString(i18n.language)}
            </time>
          </li>
        ))}
      </ul>
      {!(isLoading || isError) && movements.length === 0 ? (
        <p>{t("pages.inventory.emptyHistory")}</p>
      ) : null}
    </>
  );
}
function Slots() {
  const { t } = useTranslation();
  const {
    state: { slots, isLoading, isError },
  } = useWorkspaceContext();
  return (
    <>
      <ul className="divide-y text-sm">
        {slots.map((slot) => (
          <li className="py-3 wrap-anywhere" key={slot.id}>
            {slot.name}
          </li>
        ))}
      </ul>
      {!(isLoading || isError) && slots.length === 0 ? (
        <p>{t("pages.inventory.emptySlots")}</p>
      ) : null}
    </>
  );
}
export const Inventory = {
  Root,
  Summary,
  ReadError,
  Navigation,
  Filters,
  StockTable,
  History,
  Slots,
};
