import { Delete02Icon, Edit02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ChangeEvent, PropsWithChildren } from "react";
import { createContext, use, useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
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
    actions: { edit, requestDelete },
  } = useWorkspaceContext();
  const openEdit = useCallback(() => edit(item), [edit, item]);
  const openDelete = useCallback(
    () => requestDelete(item),
    [requestDelete, item]
  );
  return (
    <div className="flex gap-1">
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
    <ul
      aria-busy={isLoading}
      aria-label={t("pages.inventory.levels")}
      className="bg-accent text-card-foreground divide-y rounded-2xl text-sm"
    >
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
    </ul>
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
  StockList,
  History,
  Slots,
};
