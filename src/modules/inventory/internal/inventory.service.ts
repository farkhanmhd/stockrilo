import type { TransactionRunner } from "@/db/database";
import type { SessionClientContract } from "@/modules/auth/session.client";
import type {
  AdjustStockInput,
  BomSlot,
  CreateInventoryItemInput,
  InventoryItem,
  InventoryResult,
  MovementFilter,
  StockMovement,
  UpdateInventoryItemInput,
} from "./inventory.model";
import {
  adjustmentSchema,
  createSchema,
  slotNameSchema,
  updateSchema,
  validAdjustmentReason,
} from "./inventory.model";
import type { InventoryRepositoryContract } from "./inventory.repository";
import { getBaseUnit, toBaseQuantity } from "./inventory-units";

function timestamp(previous?: string) {
  const now = Date.now();
  return new Date(
    previous ? Math.max(now, Date.parse(previous)) : now
  ).toISOString();
}

function success<T>(data: T): InventoryResult<T> {
  return { status: "success", data };
}

export function calculateAdjustment(
  item: InventoryItem,
  input: Omit<AdjustStockInput, "requestId">
): InventoryResult<Pick<StockMovement, "balance" | "delta" | "type">> {
  const quantity = toBaseQuantity(input.quantity, input.unit);
  if (
    !validAdjustmentReason(input) ||
    quantity === null ||
    getBaseUnit(input.unit) !== item.baseUnit
  ) {
    return { status: "invalid" };
  }
  const current = Math.round(item.quantityOnHand * 1000);
  const amount = Math.round(quantity * 1000);
  let next = amount;
  let type: StockMovement["type"] = "adjustment";
  if (input.operation === "add") {
    next = current + amount;
    type = "addition";
  } else if (input.operation === "deduct") {
    next = current - amount;
    type = input.reason ?? "adjustment";
  }
  if (next < 0) {
    return {
      status: "insufficientStock",
      available: item.quantityOnHand,
      baseUnit: item.baseUnit,
    };
  }
  if (next === current) {
    return { status: "noChange" };
  }
  const balance = toBaseQuantity(next / 1000, item.baseUnit);
  if (balance === null) {
    return { status: "invalid" };
  }
  return success({ balance, delta: (next - current) / 1000, type });
}

/** Each operation validates the session in its transaction. Returns `signedOut` for a stale session or `storageError` after transaction failure. */
export interface InventoryServiceContract {
  /**
   * Adds, deducts, or sets stock in a compatible unit and records the movement
   * atomically. Returns the updated item, `invalid` for bad input, or `notFound`
   * for a missing or deleted item.
   * Reuse the request ID on retry. A recorded ID returns `duplicate` and an unchanged
   * balance returns `noChange`.
   * `insufficientStock` includes the available balance and base unit. Failed adjustments
   * leave stock and history unchanged.
   */
  AdjustStock: (
    sessionId: string,
    id: string,
    input: AdjustStockInput
  ) => Promise<InventoryResult<InventoryItem>>;
  /**
   * Creates and returns a slot with a lowercase, underscore-separated name.
   * Returns `invalid` or `duplicate` if the normalized name fails validation.
   */
  CreateBomSlot: (
    sessionId: string,
    name: string
  ) => Promise<InventoryResult<BomSlot>>;
  /**
   * Creates an item and its initial movement atomically. Supply both quantities in the
   * display unit and a unique request ID.
   * Returns the saved item, `invalid` for bad input, `notFound` for a missing slot, or
   * `duplicate` for a recorded request ID.
   */
  CreateInventoryItem: (
    sessionId: string,
    input: CreateInventoryItemInput
  ) => Promise<InventoryResult<InventoryItem>>;
  /**
   * Deletes an unused slot. Returns `inUse` for an active reference or `notFound` for a
   * missing slot.
   */
  DeleteBomSlot: (
    sessionId: string,
    id: string
  ) => Promise<InventoryResult<void>>;
  /**
   * Soft-deletes an active item and clears its default slot while retaining history.
   * Returns `notFound` if missing or already deleted.
   */
  DeleteInventoryItem: (
    sessionId: string,
    id: string
  ) => Promise<InventoryResult<void>>;
  /** Returns the active item or `notFound` if it is missing or deleted. */
  GetInventoryItemById: (
    sessionId: string,
    id: string
  ) => Promise<InventoryResult<InventoryItem>>;
  /**
   * Returns active items in request order, preserving repeated IDs and omitting missing
   * or deleted items.
   */
  GetInventoryItemsByIds: (
    sessionId: string,
    ids: readonly string[]
  ) => Promise<InventoryResult<InventoryItem[]>>;
  /** Returns all reusable slots sorted by normalized name. */
  ListBomSlots: (sessionId: string) => Promise<InventoryResult<BomSlot[]>>;
  /** Returns all active items across every kind and stock level. */
  ListInventoryItems: (
    sessionId: string
  ) => Promise<InventoryResult<InventoryItem[]>>;
  /**
   * Returns historical snapshots newest first, including deleted items. Optional item and
   * type filters apply together.
   */
  ListStockMovements: (
    sessionId: string,
    filter?: MovementFilter
  ) => Promise<InventoryResult<StockMovement[]>>;
  /**
   * Renames a slot without changing its ID. Returns `invalid`, `duplicate`, or `notFound`
   * if the rename fails validation.
   */
  UpdateBomSlot: (
    sessionId: string,
    id: string,
    name: string
  ) => Promise<InventoryResult<BomSlot>>;
  /**
   * Updates metadata without changing stock or recording a movement. Supply the minimum
   * in the resulting display unit or omit it to retain the canonical threshold.
   * Returns the updated item, `invalid` for incompatible units or malformed input, or
   * `notFound` for a missing active item or slot.
   */
  UpdateInventoryItem: (
    sessionId: string,
    id: string,
    input: UpdateInventoryItemInput
  ) => Promise<InventoryResult<InventoryItem>>;
}
export class InventoryService implements InventoryServiceContract {
  private readonly repository: InventoryRepositoryContract;
  private readonly sessions: SessionClientContract;
  private readonly transactions: TransactionRunner;
  constructor(
    repository: InventoryRepositoryContract,
    sessions: SessionClientContract,
    transactions: TransactionRunner
  ) {
    this.repository = repository;
    this.sessions = sessions;
    this.transactions = transactions;
  }

  private async Run<T>(
    sessionId: string,
    mode: "r" | "rw",
    tables: string[],
    operation: (actorId: string) => Promise<InventoryResult<T>>
  ): Promise<InventoryResult<T>> {
    try {
      return await this.transactions.transaction(
        mode,
        ["sessions", ...tables],
        async (): Promise<InventoryResult<T>> => {
          const actor = await this.sessions.GetActor(sessionId);
          if (!actor) {
            return { status: "signedOut" };
          }
          return operation(actor);
        }
      );
    } catch {
      return { status: "storageError" };
    }
  }

  ListInventoryItems(sessionId: string) {
    return this.Run(sessionId, "r", ["inventoryItems"], async () =>
      success(await this.repository.ListItems())
    );
  }
  GetInventoryItemById(sessionId: string, id: string) {
    return this.Run<InventoryItem>(
      sessionId,
      "r",
      ["inventoryItems"],
      async () => {
        const item = await this.repository.GetItem(id);
        return item ? success(item) : { status: "notFound" };
      }
    );
  }
  GetInventoryItemsByIds(sessionId: string, ids: readonly string[]) {
    return this.Run(sessionId, "r", ["inventoryItems"], async () =>
      success(await this.repository.GetItems(ids))
    );
  }
  CreateInventoryItem(sessionId: string, input: CreateInventoryItemInput) {
    return this.Run<InventoryItem>(
      sessionId,
      "rw",
      ["inventoryItems", "stockMovements", "bomSlots"],
      async (actorId) => {
        const parsed = createSchema.safeParse(input);
        if (!parsed.success) {
          return { status: "invalid" };
        }
        const {
          requestId,
          displayUnit,
          category,
          name,
          defaultSlotId = null,
          kind = "ingredient",
          initialStock,
          minimumStock,
        } = parsed.data;
        const quantity = toBaseQuantity(initialStock, displayUnit);
        const minimum = toBaseQuantity(minimumStock, displayUnit);
        if (quantity === null || minimum === null) {
          return { status: "invalid" };
        }
        if (await this.repository.GetMovement(requestId)) {
          return { status: "duplicate" };
        }
        if (defaultSlotId && !(await this.repository.GetSlot(defaultSlotId))) {
          return { status: "notFound" };
        }
        const createdAt = await this.repository.NextTimestamp();
        const item: InventoryItem = {
          id: crypto.randomUUID(),
          displayUnit,
          category,
          name,
          defaultSlotId,
          kind,
          baseUnit: getBaseUnit(displayUnit),
          quantityOnHand: quantity,
          minimumStock: minimum,
          createdAt,
          updatedAt: createdAt,
          deletedAt: null,
        };
        await this.repository.InsertItem(item);
        await this.repository.AppendMovement({
          id: requestId,
          actorId,
          inventoryItemId: item.id,
          itemName: name,
          type: "initial",
          delta: quantity,
          balance: quantity,
          baseUnit: item.baseUnit,
          note: "",
          createdAt,
        });
        return success(item);
      }
    );
  }

  UpdateInventoryItem(
    sessionId: string,
    id: string,
    input: UpdateInventoryItemInput
  ) {
    return this.Run<InventoryItem>(
      sessionId,
      "rw",
      ["inventoryItems", "bomSlots"],
      async () => {
        const parsed = updateSchema.safeParse(input);
        if (!parsed.success) {
          return { status: "invalid" };
        }
        const item = await this.repository.GetItem(id);
        if (!item) {
          return { status: "notFound" };
        }
        const changes = parsed.data;
        const displayUnit = changes.displayUnit ?? item.displayUnit;
        if (getBaseUnit(displayUnit) !== item.baseUnit) {
          return { status: "invalid" };
        }
        const minimumStock =
          changes.minimumStock === undefined
            ? item.minimumStock
            : toBaseQuantity(changes.minimumStock, displayUnit);
        if (minimumStock === null) {
          return { status: "invalid" };
        }
        const defaultSlotId =
          changes.defaultSlotId === undefined
            ? item.defaultSlotId
            : changes.defaultSlotId;
        if (defaultSlotId && !(await this.repository.GetSlot(defaultSlotId))) {
          return { status: "notFound" };
        }
        const updated = {
          ...item,
          displayUnit,
          minimumStock,
          defaultSlotId,
          name: changes.name ?? item.name,
          category: changes.category ?? item.category,
          updatedAt: timestamp(item.updatedAt),
        };
        await this.repository.SaveItem(updated);
        return success(updated);
      }
    );
  }

  DeleteInventoryItem(sessionId: string, id: string) {
    return this.Run<void>(sessionId, "rw", ["inventoryItems"], async () => {
      const item = await this.repository.GetItem(id);
      if (!item) {
        return { status: "notFound" };
      }
      const deletedAt = timestamp(item.updatedAt);
      await this.repository.SaveItem({
        ...item,
        deletedAt,
        updatedAt: deletedAt,
        defaultSlotId: null,
      });
      return success(undefined);
    });
  }
  AdjustStock(sessionId: string, id: string, input: AdjustStockInput) {
    return this.Run<InventoryItem>(
      sessionId,
      "rw",
      ["inventoryItems", "stockMovements"],
      async (actorId) => {
        const parsed = adjustmentSchema.safeParse(input);
        if (!parsed.success) {
          return { status: "invalid" };
        }
        const { requestId, note = "" } = parsed.data;
        if (await this.repository.GetMovement(requestId)) {
          return { status: "duplicate" };
        }
        const item = await this.repository.GetItem(id);
        if (!item) {
          return { status: "notFound" };
        }
        const result = calculateAdjustment(item, parsed.data);
        if (result.status !== "success") {
          return result;
        }
        const createdAt = await this.repository.NextTimestamp(item.updatedAt);
        const updated = {
          ...item,
          quantityOnHand: result.data.balance,
          updatedAt: createdAt,
        };
        await this.repository.SaveItem(updated);
        await this.repository.AppendMovement({
          ...result.data,
          id: requestId,
          inventoryItemId: id,
          actorId,
          itemName: item.name,
          baseUnit: item.baseUnit,
          note,
          createdAt,
        });
        return success(updated);
      }
    );
  }
  ListStockMovements(sessionId: string, filter: MovementFilter = {}) {
    return this.Run(sessionId, "r", ["stockMovements"], async () =>
      success(await this.repository.ListMovements(filter))
    );
  }
  ListBomSlots(sessionId: string) {
    return this.Run(sessionId, "r", ["bomSlots"], async () =>
      success(await this.repository.ListSlots())
    );
  }
  CreateBomSlot(sessionId: string, name: string) {
    return this.WriteSlot(sessionId, name);
  }
  UpdateBomSlot(sessionId: string, id: string, name: string) {
    return this.WriteSlot(sessionId, name, id);
  }
  private WriteSlot(sessionId: string, name: string, id?: string) {
    return this.Run<BomSlot>(sessionId, "rw", ["bomSlots"], async () => {
      const parsed = slotNameSchema.safeParse(name);
      if (!parsed.success) {
        return { status: "invalid" };
      }
      const existing =
        id === undefined ? undefined : await this.repository.GetSlot(id);
      if (id !== undefined && !existing) {
        return { status: "notFound" };
      }
      const duplicate = await this.repository.FindSlot(parsed.data);
      if (duplicate && duplicate.id !== id) {
        return { status: "duplicate" };
      }
      const now = timestamp(existing?.updatedAt);
      const slot = {
        id: existing?.id ?? crypto.randomUUID(),
        name: parsed.data,
        normalizedName: parsed.data,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await this.repository.SaveSlot(slot);
      return success(slot);
    });
  }
  DeleteBomSlot(sessionId: string, id: string) {
    return this.Run<void>(
      sessionId,
      "rw",
      ["inventoryItems", "bomSlots"],
      async () => {
        if (!(await this.repository.GetSlot(id))) {
          return { status: "notFound" };
        }
        if (await this.repository.SlotInUse(id)) {
          return { status: "inUse" };
        }
        await this.repository.DeleteSlot(id);
        return success(undefined);
      }
    );
  }
}
