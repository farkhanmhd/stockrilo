import {
  Add01Icon,
  ArrowDown02Icon,
  ArrowUp02Icon,
  Delete02Icon,
  Edit02Icon,
  PlusMinusIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ColumnDef } from "@tanstack/react-table";
import { useTable } from "@tanstack/react-table";
import type { ChangeEvent, PropsWithChildren } from "react";
import { createContext, use, useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { DataTableProvider } from "@/components/table/context";
import { DataTable } from "@/components/table/data-table";
import type { DataTableFeatures } from "@/components/table/data-table-features";
import { features } from "@/components/table/data-table-features";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { cn } from "@/lib/utils";
import type { useInventory } from "@/modules/inventory/hooks/use-inventory";
import { getStockLevels } from "@/modules/inventory/hooks/use-inventory";
import type {
  InventoryItem,
  InventoryUnit,
  StockMovement,
} from "@/modules/inventory/inventory.client";
import { convertQuantity } from "@/modules/inventory/inventory.client";
import { useUsers } from "@/modules/users/hooks/use-users";

type InventoryState = ReturnType<typeof useInventory>;
const statuses = ["all", "inStock", "lowStock", "outOfStock"] as const;
const variants = {
  inStock: "outline",
  lowStock: "secondary",
  outOfStock: "destructive",
} as const;

export function useQuantity() {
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
  return ({ baseUnit, displayUnit, quantityOnHand }: InventoryItem) => {
    const balance = convertQuantity(quantityOnHand, baseUnit, displayUnit);
    if (balance === null) {
      return `${numbers.format(quantityOnHand)} ${unitLabel(baseUnit)}`;
    }
    return `${numbers.format(balance)} ${unitLabel(displayUnit)}`;
  };
}

function useWorkspace(data: InventoryState) {
  const {
    items,
    slots,
    retry,
    createItem,
    updateItem,
    deleteItem,
    ...snapshot
  } = data;
  const [adjusting, adjust] = useState<InventoryItem | null>(null);
  const closeAdjustment = useCallback(() => adjust(null), []);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [deleting, setDeleting] = useState<InventoryItem | null>(null);
  const closeEdit = useCallback(() => setEditing(null), []);
  const closeDelete = useCallback(() => setDeleting(null), []);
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
      adjusting: items.find((item) => item.id === adjusting?.id) ?? adjusting,
      editing,
      deleting,
      slots,
      rows,
      search,
      status,
      counts: { ...summary, movements: data.movements.length },
      hasStock: items.some((item) => item.kind !== "finishedGood"),
    },
    actions: {
      onSearch,
      onStatus,
      retry,
      createItem,
      updateItem,
      deleteItem,
      adjust,
      closeAdjustment,
      edit: setEditing,
      requestDelete: setDeleting,
      closeEdit,
      closeDelete,
    },
  };
}
const InventoryContext = createContext<ReturnType<typeof useWorkspace> | null>(
  null
);
export function useWorkspaceContext() {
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
function Filters({ children }: PropsWithChildren) {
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
        <SelectTrigger
          aria-label={t("pages.inventory.status")}
          className="max-sm:flex-auto"
        >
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
      {children}
    </div>
  );
}

function RowActions({ item }: { item: InventoryItem }) {
  const { t } = useTranslation();
  const {
    actions: { adjust, edit, requestDelete },
  } = useWorkspaceContext();
  const openAdjustment = useCallback(() => adjust(item), [adjust, item]);
  const openEdit = useCallback(() => edit(item), [edit, item]);
  const openDelete = useCallback(
    () => requestDelete(item),
    [requestDelete, item]
  );
  return (
    <div className="flex gap-1">
      <Button
        aria-label={t("pages.inventory.adjustment.adjustNamed", {
          name: item.name,
        })}
        onClick={openAdjustment}
        size="icon-sm"
        title={t("pages.inventory.adjustment.adjust")}
        type="button"
        variant="outline"
      >
        <HugeiconsIcon aria-hidden="true" icon={PlusMinusIcon} />
      </Button>
      <Button
        aria-label={t("pages.inventory.editNamed", { name: item.name })}
        onClick={openEdit}
        size="icon-sm"
        title={t("pages.inventory.edit")}
        type="button"
        variant="outline"
      >
        <HugeiconsIcon aria-hidden="true" icon={Edit02Icon} />
      </Button>
      <Button
        aria-label={t("pages.inventory.deleteNamed", { name: item.name })}
        onClick={openDelete}
        size="icon-sm"
        title={t("pages.inventory.deleteItem")}
        type="button"
        variant="destructive"
      >
        <HugeiconsIcon aria-hidden="true" icon={Delete02Icon} />
      </Button>
    </div>
  );
}
function InventoryList({
  children,
  label,
}: PropsWithChildren<{ label: string }>) {
  const {
    state: { isLoading },
  } = useWorkspaceContext();
  return (
    <ul
      aria-busy={isLoading}
      aria-label={label}
      className="bg-accent text-card-foreground divide-y rounded-2xl text-sm"
    >
      {children}
    </ul>
  );
}

function StockList() {
  const {
    state: { rows, isLoading, isError, hasStock },
  } = useWorkspaceContext();
  const { t } = useTranslation();
  const quantity = useQuantity();
  if (isError) {
    return null;
  }
  if (!isLoading && rows.length === 0) {
    return (
      <p
        className="text-muted-foreground rounded-2xl border p-5 text-center text-sm"
        role="status"
      >
        {t(hasStock ? "pages.inventory.noResults" : "pages.inventory.empty")}
      </p>
    );
  }
  return (
    <InventoryList label={t("pages.inventory.levels")}>
      {isLoading ? (
        <li className="flex items-center justify-between gap-4 p-4">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-5 w-20" />
        </li>
      ) : null}
      {rows.map((item) => (
        <li
          className="flex flex-wrap items-center justify-between gap-3 p-4 wrap-anywhere"
          key={item.id}
        >
          <div className="min-w-0 flex-[1_1_9rem] space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="font-medium">{item.name}</p>
              <Badge variant={variants[item.status]}>
                {t(`pages.inventory.${item.status}`)}
              </Badge>
            </div>
            {item.slotName ? (
              <p className="text-muted-foreground text-xs">
                {t("pages.inventory.slot")} · {item.slotName}
              </p>
            ) : null}
          </div>
          <p className="max-w-1/2 text-right font-medium tabular-nums">
            <span className="sr-only">{t("pages.inventory.balance")} </span>
            {quantity(item)}
          </p>
          <RowActions item={item} />
        </li>
      ))}
    </InventoryList>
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
      className="w-full border-b group-data-horizontal/tabs:h-auto max-sm:px-0 sm:mb-2 sm:w-fit"
      variant="line"
    >
      {(["levels", "history", "slots"] as const).map((key) => (
        <TabsTrigger
          className="h-auto px-1 py-2.5 sm:flex-none sm:px-4 sm:py-2"
          key={key}
          value={key}
        >
          {key === "slots" ? (
            t("pages.inventory.slots")
          ) : (
            <>
              <span className="sm:hidden">
                {t(`pages.inventory.mobile.${key}`)}
              </span>
              <span className="hidden sm:inline">
                {t(`pages.inventory.${key}`)}
              </span>
            </>
          )}
        </TabsTrigger>
      ))}
    </TabsList>
  );
}
const historyColumns: ColumnDef<DataTableFeatures, StockMovement>[] = [
  { accessorKey: "itemName" },
];
function movementId(move: StockMovement) {
  return move.id;
}

function HistoryFilter({
  items,
  onChange,
  value,
}: {
  items: { label: string; value: string }[];
  onChange: (value: string | null) => void;
  value: string;
}) {
  return (
    <Select items={items} onValueChange={onChange} value={value}>
      <SelectTrigger
        aria-label={items[0]?.label}
        className={buttonVariants({
          variant: "secondary",
          className: "max-w-full min-w-0 max-sm:flex-auto",
        })}
      >
        <SelectValue className="truncate" />
      </SelectTrigger>
      <SelectContent className="w-auto max-w-(--available-width) min-w-(--anchor-width)">
        <SelectGroup>
          {items.map((option) => (
            <SelectItem
              className="*:min-w-0"
              key={option.value}
              value={option.value}
            >
              <span className="wrap-anywhere whitespace-normal">
                {option.label}
              </span>
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

function historyOptions(movements: readonly StockMovement[]) {
  const names = new Map<string, string>();
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  const types = new Set<StockMovement["type"]>();
  for (const move of movements) {
    types.add(move.type);
    if (names.has(move.inventoryItemId)) {
      continue;
    }
    names.set(move.inventoryItemId, move.itemName);
    if (seen.has(move.itemName)) {
      duplicates.add(move.itemName);
    }
    seen.add(move.itemName);
  }
  return {
    types: [...types],
    items: Array.from(names, ([value, name]) => ({
      value,
      label: duplicates.has(name) ? `${name} (${value})` : name,
    })),
  };
}

function movementStyle(delta: number) {
  if (delta > 0) {
    return {
      icon: ArrowUp02Icon,
      background: "bg-success/15",
      text: "text-[color-mix(in_oklab,var(--color-success)_60%,var(--foreground))] dark:text-success",
    };
  }
  if (delta < 0) {
    return {
      icon: ArrowDown02Icon,
      background: "bg-destructive/15",
      text: "text-[color-mix(in_oklab,var(--destructive)_85%,var(--foreground))] dark:text-destructive",
    };
  }
  return {
    icon: Add01Icon,
    background: "bg-muted",
    text: "text-muted-foreground",
  };
}

function History() {
  const { t, i18n } = useTranslation();
  const {
    state: { movements, isLoading, isError },
  } = useWorkspaceContext();
  const users = useUsers();
  const actors = new Map(
    users?.status === "ok"
      ? users.data.map((user) => [user.id, user.fullName])
      : []
  );
  const [item, setItem] = useState("");
  const [type, setType] = useState("");
  const options = useMemo(() => historyOptions(movements), [movements]);
  const rows = useMemo(
    () =>
      movements.filter(
        (move) =>
          (!item || move.inventoryItemId === item) &&
          (!type || move.type === type)
      ),
    [item, type, movements]
  );
  const table = useTable({
    columns: historyColumns,
    data: rows,
    features,
    getRowId: movementId,
    initialState: { pagination: { pageSize: 10, pageIndex: 0 } },
  });
  const onItem = useCallback(
    (value: string | null) => {
      table.setPageIndex(0);
      setItem(value ?? "");
    },
    [table]
  );
  const onType = useCallback(
    (value: string | null) => {
      table.setPageIndex(0);
      setType(value ?? "");
    },
    [table]
  );
  const changes = new Intl.NumberFormat(i18n.language, {
    maximumFractionDigits: 3,
    signDisplay: "exceptZero",
  });
  const timestamps = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: "medium",
    timeStyle: "short",
    hourCycle: "h23",
  });
  if (isError) {
    return null;
  }
  return (
    <DataTableProvider isLoading={isLoading} table={table}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap gap-2">
          <HistoryFilter
            items={[
              { value: "", label: t("pages.inventory.allItems") },
              ...options.items,
            ]}
            onChange={onItem}
            value={item}
          />
          <HistoryFilter
            items={[
              { value: "", label: t("pages.inventory.allTypes") },
              ...options.types.map((value) => ({
                value,
                label: t(`pages.inventory.movementType.${value}`),
              })),
            ]}
            onChange={onType}
            value={type}
          />
        </div>
        {rows.length > 0 ? <DataTable.Pagination variant="compact" /> : null}
      </div>
      {!isLoading && rows.length === 0 ? (
        <p
          className="text-muted-foreground rounded-2xl border p-5 text-center text-sm"
          role="status"
        >
          {t(
            movements.length === 0
              ? "pages.inventory.emptyHistory"
              : "pages.inventory.noMatchingMovements"
          )}
        </p>
      ) : (
        <InventoryList label={t("pages.inventory.history")}>
          {isLoading ? (
            <li className="flex justify-between gap-3 p-4">
              <Skeleton className="h-10 w-36" />
              <Skeleton className="h-10 w-24" />
            </li>
          ) : null}
          {table.getRowModel().rows.map(({ original: move }) => {
            const unit =
              move.baseUnit === "pcs"
                ? t("pages.inventory.pcs")
                : move.baseUnit;
            const style = movementStyle(move.delta);
            return (
              <li
                className="grid grid-cols-[auto_minmax(0,1fr)_fit-content(45%)] items-center gap-x-3 gap-y-1 p-4 wrap-anywhere"
                key={move.id}
              >
                <span
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full",
                    style.background,
                    style.text
                  )}
                >
                  <HugeiconsIcon
                    aria-hidden="true"
                    icon={style.icon}
                    size={16}
                    strokeWidth={2}
                  />
                </span>
                <div className="space-y-1">
                  <p className="font-medium">{move.itemName}</p>
                  <p className="text-muted-foreground text-xs">
                    {t(`pages.inventory.movementType.${move.type}`)} ·{" "}
                    <time className="tabular-nums" dateTime={move.createdAt}>
                      {timestamps.format(new Date(move.createdAt))}
                    </time>
                  </p>
                </div>
                <div className="space-y-1 text-right">
                  <p className={cn("font-medium tabular-nums", style.text)}>
                    {changes.format(move.delta)} {unit}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {t("pages.inventory.movementActor", {
                      actor: actors.get(move.actorId) ?? move.actorId,
                    })}
                  </p>
                </div>
                {move.note ? (
                  <p className="text-muted-foreground col-start-2 col-end-4 text-xs whitespace-pre-wrap">
                    {move.note}
                  </p>
                ) : null}
              </li>
            );
          })}
        </InventoryList>
      )}
    </DataTableProvider>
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
  StockList,
  History,
  Slots,
};
