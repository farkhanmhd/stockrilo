import { Tabs } from "@base-ui/react/tabs";
import type { ChangeEvent } from "react";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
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

function StockTable({
  rows,
  isLoading,
}: Pick<ReturnType<typeof getStockLevels>, "rows"> & { isLoading: boolean }) {
  const { t } = useTranslation();
  const quantity = useQuantity();
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table
        aria-busy={isLoading}
        aria-label={t("pages.inventory.levels")}
        className="w-full text-left text-sm"
      >
        <thead className="bg-muted text-muted-foreground">
          <tr>
            {(
              [
                "item",
                "balance",
                "minimum",
                "status",
                "category",
                "slot",
              ] as const
            ).map((key) => (
              <th
                className="px-2 py-3 font-medium whitespace-nowrap sm:px-4"
                key={key}
                scope="col"
              >
                {t(`pages.inventory.${key}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((item) => (
            <tr className="*:px-2 *:py-3 sm:*:px-4" key={item.id}>
              <th className="min-w-32 font-medium wrap-anywhere" scope="row">
                {item.name}
              </th>
              <td className="whitespace-nowrap tabular-nums">
                {quantity(item, item.quantityOnHand)}
              </td>
              <td className="whitespace-nowrap tabular-nums">
                {quantity(item, item.minimumStock)}
              </td>
              <td>
                <Badge variant={variants[item.status]}>
                  {t(`pages.inventory.${item.status}`)}
                </Badge>
              </td>
              <td className="min-w-28 wrap-anywhere">{item.category || "—"}</td>
              <td className="min-w-28 wrap-anywhere">{item.slotName ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StockLevels({ items, slots, isLoading, isError }: InventoryState) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<(typeof statuses)[number]>("all");
  const onSearch = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setSearch(event.target.value),
    []
  );
  const onStatus = useCallback(
    (event: ChangeEvent<HTMLSelectElement>) =>
      setStatus(
        statuses.find((value) => value === event.target.value) ?? "all"
      ),
    []
  );
  const clear = useCallback(() => {
    setStatus("all");
    setSearch("");
  }, []);
  const { rows } = getStockLevels(items, slots, search, status);
  const hasStock = items.some((item) => item.kind !== "finishedGood");
  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex flex-wrap gap-2">
        <Input
          aria-label={t("pages.inventory.search")}
          className="min-w-full flex-1 sm:min-w-56"
          onChange={onSearch}
          placeholder={t("pages.inventory.search")}
          type="search"
          value={search}
        />
        <select
          aria-label={t("pages.inventory.status")}
          className="bg-background border-input focus-visible:ring-ring h-9 rounded-lg border px-3 text-sm focus-visible:ring-2"
          onChange={onStatus}
          value={status}
        >
          {statuses.map((value) => (
            <option key={value} value={value}>
              {t(`pages.inventory.${value}`)}
            </option>
          ))}
        </select>
        <Button
          disabled={!search && status === "all"}
          onClick={clear}
          type="button"
          variant="outline"
        >
          {t("pages.inventory.clear")}
        </Button>
      </div>
      <StockTable isLoading={isLoading} rows={rows} />
      {!(isError || isLoading) && rows.length === 0 ? (
        <p
          className="text-muted-foreground py-6 text-center text-sm"
          role="status"
        >
          {t(hasStock ? "pages.inventory.noResults" : "pages.inventory.empty")}
        </p>
      ) : null}
    </div>
  );
}

export function InventoryView(state: InventoryState) {
  const { t, i18n } = useTranslation();
  const { items, slots, movements, isLoading, isError, retry } = state;
  const levels = getStockLevels(items, slots, "", "all");
  const counts = { ...levels, movements: movements.length };
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5 py-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(["total", "lowStock", "outOfStock", "movements"] as const).map(
          (key) => (
            <Card
              className="gap-1 rounded-2xl border px-4 shadow-none"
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
      {isError ? (
        <div className="flex flex-wrap items-center gap-3 text-sm" role="alert">
          {t("pages.inventory.loadError")}
          <Button onClick={retry} type="button" variant="outline">
            {t("pages.inventory.retry")}
          </Button>
        </div>
      ) : null}
      <Tabs.Root className="min-w-0" defaultValue="levels">
        <Tabs.List className="mb-4 flex border-b">
          {(["levels", "history", "slots"] as const).map((key) => (
            <Tabs.Tab
              className="text-muted-foreground data-active:border-primary data-active:text-foreground focus-visible:ring-ring flex-1 border-b-2 border-transparent px-2 py-3 text-sm font-medium focus-visible:ring-2 focus-visible:ring-inset sm:flex-none sm:px-4"
              key={key}
              value={key}
            >
              {t(`pages.inventory.${key}`)}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        <Tabs.Panel keepMounted value="levels">
          <StockLevels {...state} />
        </Tabs.Panel>
        <Tabs.Panel value="history">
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
        </Tabs.Panel>
        <Tabs.Panel value="slots">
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
        </Tabs.Panel>
      </Tabs.Root>
    </div>
  );
}
