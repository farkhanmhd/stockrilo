import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useState } from "react";
import type {
  AdjustStockInput,
  BomSlot,
  CreateInventoryItemInput,
  InventoryItem,
  StockStatus,
  UpdateInventoryItemInput,
} from "../inventory.client";
import { getStockStatus, inventoryClient } from "../inventory.client";

export function useAdjustStock(sessionId: string) {
  return useCallback(
    (id: string, input: AdjustStockInput) =>
      inventoryClient.AdjustStock(sessionId, id, input),
    [sessionId]
  );
}

export function useInventory(sessionId: string) {
  const createItem = useCallback(
    (input: CreateInventoryItemInput) =>
      inventoryClient.CreateInventoryItem(sessionId, input),
    [sessionId]
  );
  const updateItem = useCallback(
    async (id: string, input: UpdateInventoryItemInput) => {
      const result = await inventoryClient.UpdateInventoryItem(
        sessionId,
        id,
        input
      );
      if (result.status === "notFound" && input.defaultSlotId) {
        const current = await inventoryClient.GetInventoryItemById(
          sessionId,
          id
        );
        if (current.status === "success") {
          return { status: "slotMissing" } as const;
        }
        return current;
      }
      return result;
    },
    [sessionId]
  );
  const deleteItem = useCallback(
    (id: string) => inventoryClient.DeleteInventoryItem(sessionId, id),
    [sessionId]
  );
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((previous) => previous + 1), []);
  const snapshot = useLiveQuery(async () => {
    const [items, slots, movements] = await Promise.all([
      inventoryClient.ListInventoryItems(sessionId),
      inventoryClient.ListBomSlots(sessionId),
      inventoryClient.ListStockMovements(sessionId),
    ]);
    const data =
      items.status === "success" &&
      slots.status === "success" &&
      movements.status === "success"
        ? { items: items.data, slots: slots.data, movements: movements.data }
        : null;
    return { sessionId, attempt, data };
  }, [sessionId, attempt]);
  const data =
    snapshot?.sessionId === sessionId && snapshot.attempt === attempt
      ? snapshot.data
      : undefined;
  return {
    items: data?.items ?? [],
    slots: data?.slots ?? [],
    movements: data?.movements ?? [],
    isLoading: data === undefined,
    isError: data === null,
    retry,
    createItem,
    updateItem,
    deleteItem,
  };
}

export function getStockLevels(
  items: readonly InventoryItem[],
  slots: readonly BomSlot[],
  search: string,
  status: StockStatus | "all"
) {
  const names = new Map(slots.map((slot) => [slot.id, slot.name]));
  const query = search.trim().toLowerCase();
  const levels = items.map((item) => ({
    ...item,
    status: getStockStatus(item.quantityOnHand, item.minimumStock),
    slotName: item.defaultSlotId ? names.get(item.defaultSlotId) : undefined,
  }));
  return {
    total: levels.length,
    lowStock: levels.filter((item) => item.status === "lowStock").length,
    outOfStock: levels.filter((item) => item.status === "outOfStock").length,
    rows: levels.filter(
      (item) =>
        item.kind !== "finishedGood" &&
        (status === "all" || item.status === status) &&
        (item.name.toLowerCase().includes(query) ||
          item.category.toLowerCase().includes(query))
    ),
  };
}
