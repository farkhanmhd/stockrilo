import type { StockriloDatabase } from "@/db/database";
import { db } from "@/db/database";
import { createSessionClient } from "@/modules/auth/session.client";
import type {
  AdjustStockInput,
  CreateInventoryItemInput,
  MovementFilter,
  UpdateInventoryItemInput,
} from "./internal/inventory.model";
import { InventoryRepository } from "./internal/inventory.repository";
import type { InventoryServiceContract } from "./internal/inventory.service";
import { InventoryService } from "./internal/inventory.service";

export type {
  AdjustStockInput,
  BomSlot,
  CreateInventoryItemInput,
  InventoryItem,
  InventoryResult,
  MovementFilter,
  StockMovement,
  UpdateInventoryItemInput,
} from "./internal/inventory.model";
export { slotNameSchema } from "./internal/inventory.model";
export { calculateAdjustment } from "./internal/inventory.service";
export type {
  BaseUnit,
  InventoryUnit,
  StockStatus,
} from "./internal/inventory-units";
export {
  baseUnits,
  convertQuantity,
  getBaseUnit,
  getCompatibleUnits,
  getStockStatus,
  inventoryUnits,
  toBaseQuantity,
} from "./internal/inventory-units";

/** Calls resolve with a result status. Session and storage failures return `signedOut` and `storageError` instead of rejecting. */
export interface InventoryClientContract {
  /**
   * Adds, deducts, or sets stock in a compatible unit and records the movement
   * atomically. Returns the updated item, `invalid` for bad input, or `notFound`
   * for a missing or deleted item.
   * Reuse the request ID on retry. A recorded ID returns `duplicate` and an unchanged
   * balance returns `noChange`.
   * `insufficientStock` includes the available balance and base unit. Failed adjustments
   * leave stock and history unchanged.
   */
  AdjustStock: InventoryServiceContract["AdjustStock"];
  /**
   * Creates and returns a slot with a lowercase, underscore-separated name.
   * Returns `invalid` or `duplicate` if the normalized name fails validation.
   */
  CreateBomSlot: InventoryServiceContract["CreateBomSlot"];
  /**
   * Creates an item and its initial movement atomically. Supply both quantities in the
   * display unit and a unique request ID.
   * Returns the saved item, `invalid` for bad input, `notFound` for a missing slot, or
   * `duplicate` for a recorded request ID.
   */
  CreateInventoryItem: InventoryServiceContract["CreateInventoryItem"];
  /**
   * Deletes an unused slot. Returns `inUse` for an active reference or `notFound` for a
   * missing slot.
   */
  DeleteBomSlot: InventoryServiceContract["DeleteBomSlot"];
  /**
   * Soft-deletes an active item and clears its default slot while retaining history.
   * Returns `notFound` if missing or already deleted.
   */
  DeleteInventoryItem: InventoryServiceContract["DeleteInventoryItem"];
  /** Returns the active item or `notFound` if it is missing or deleted. */
  GetInventoryItemById: InventoryServiceContract["GetInventoryItemById"];
  /**
   * Returns active items in request order, preserving repeated IDs and omitting missing
   * or deleted items.
   */
  GetInventoryItemsByIds: InventoryServiceContract["GetInventoryItemsByIds"];
  /** Returns all reusable slots sorted by normalized name. */
  ListBomSlots: InventoryServiceContract["ListBomSlots"];
  /** Returns all active items across every kind and stock level. */
  ListInventoryItems: InventoryServiceContract["ListInventoryItems"];
  /**
   * Returns historical snapshots newest first, including deleted items. Optional item and
   * type filters apply together.
   */
  ListStockMovements: InventoryServiceContract["ListStockMovements"];
  /**
   * Renames a slot without changing its ID. Returns `invalid`, `duplicate`, or `notFound`
   * if the rename fails validation.
   */
  UpdateBomSlot: InventoryServiceContract["UpdateBomSlot"];
  /**
   * Updates metadata without changing stock or recording a movement. Supply the minimum
   * in the resulting display unit or omit it to retain the canonical threshold.
   * Returns the updated item, `invalid` for incompatible units or malformed input, or
   * `notFound` for a missing active item or slot.
   */
  UpdateInventoryItem: InventoryServiceContract["UpdateInventoryItem"];
}

export class InventoryClient implements InventoryClientContract {
  private readonly service: InventoryServiceContract;
  constructor(database: StockriloDatabase) {
    this.service = new InventoryService(
      new InventoryRepository(database),
      createSessionClient(database),
      database
    );
  }
  ListInventoryItems(sessionId: string) {
    return this.service.ListInventoryItems(sessionId);
  }
  GetInventoryItemById(sessionId: string, id: string) {
    return this.service.GetInventoryItemById(sessionId, id);
  }
  GetInventoryItemsByIds(sessionId: string, ids: readonly string[]) {
    return this.service.GetInventoryItemsByIds(sessionId, ids);
  }
  CreateInventoryItem(sessionId: string, input: CreateInventoryItemInput) {
    return this.service.CreateInventoryItem(sessionId, input);
  }
  UpdateInventoryItem(
    sessionId: string,
    id: string,
    input: UpdateInventoryItemInput
  ) {
    return this.service.UpdateInventoryItem(sessionId, id, input);
  }
  DeleteInventoryItem(sessionId: string, id: string) {
    return this.service.DeleteInventoryItem(sessionId, id);
  }
  AdjustStock(sessionId: string, id: string, input: AdjustStockInput) {
    return this.service.AdjustStock(sessionId, id, input);
  }
  ListStockMovements(sessionId: string, filter?: MovementFilter) {
    return this.service.ListStockMovements(sessionId, filter);
  }
  ListBomSlots(sessionId: string) {
    return this.service.ListBomSlots(sessionId);
  }
  CreateBomSlot(sessionId: string, name: string) {
    return this.service.CreateBomSlot(sessionId, name);
  }
  UpdateBomSlot(sessionId: string, id: string, name: string) {
    return this.service.UpdateBomSlot(sessionId, id, name);
  }
  DeleteBomSlot(sessionId: string, id: string) {
    return this.service.DeleteBomSlot(sessionId, id);
  }
}
export const inventoryClient: InventoryClientContract = new InventoryClient(db);
