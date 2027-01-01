import type { StockriloDatabase } from "@/db/database";
import type {
  BomSlot,
  InventoryItem,
  MovementFilter,
  StockMovement,
} from "./inventory.model";

function active(item: InventoryItem | undefined): item is InventoryItem {
  return item?.deletedAt === null;
}

/** Uses the caller’s transaction. Storage failures reject the promise and propagate to the service. */
export interface InventoryRepositoryContract {
  /** Appends a movement and returns its ID. An existing ID rejects the write. */
  AppendMovement: (movement: StockMovement) => Promise<string>;
  /** Deletes by ID without checking references. A missing slot is a no-op. */
  DeleteSlot: (id: string) => Promise<void>;
  /** Returns the exact normalized-name match or undefined. */
  FindSlot: (normalizedName: string) => Promise<BomSlot | undefined>;
  /** Returns the active item or undefined for a missing or deleted record. */
  GetItem: (id: string) => Promise<InventoryItem | undefined>;
  /**
   * Returns active matches in input order, preserving repeats and skipping missing or
   * deleted items.
   */
  GetItems: (ids: readonly string[]) => Promise<InventoryItem[]>;
  /** Returns the movement for a request ID or undefined if it has not been recorded. */
  GetMovement: (id: string) => Promise<StockMovement | undefined>;
  /** Returns the slot or undefined if the ID is absent. */
  GetSlot: (id: string) => Promise<BomSlot | undefined>;
  /** Inserts a new item and returns its ID. A duplicate ID rejects the write. */
  InsertItem: (item: InventoryItem) => Promise<string>;
  /** Returns all active items, including those with zero stock. */
  ListItems: () => Promise<InventoryItem[]>;
  /**
   * Returns snapshots matching all supplied filters, newest first, including deleted
   * items’ history.
   */
  ListMovements: (filter: MovementFilter) => Promise<StockMovement[]>;
  /** Returns all slots ordered by normalized name. */
  ListSlots: () => Promise<BomSlot[]>;
  /**
   * Returns an ISO timestamp after the latest movement and at least as recent as the
   * item update. Append in the same write transaction to preserve order.
   */
  NextTimestamp: (updatedAt?: string) => Promise<string>;
  /** Inserts or replaces the entire item and returns its ID without recording a movement. */
  SaveItem: (item: InventoryItem) => Promise<string>;
  /**
   * Inserts or replaces a slot and returns its ID. A normalized name owned by another
   * slot rejects the write.
   */
  SaveSlot: (slot: BomSlot) => Promise<string>;
  /** Returns whether an active item uses this slot as its default. */
  SlotInUse: (id: string) => Promise<boolean>;
}

export class InventoryRepository implements InventoryRepositoryContract {
  private readonly database: StockriloDatabase;
  constructor(database: StockriloDatabase) {
    this.database = database;
  }
  private get items() {
    return this.database.table<InventoryItem, string>("inventoryItems");
  }
  private get movements() {
    return this.database.table<StockMovement, string>("stockMovements");
  }
  private get slots() {
    return this.database.table<BomSlot, string>("bomSlots");
  }

  ListItems() {
    return this.items.filter(active).toArray();
  }
  async GetItem(id: string) {
    const item = await this.items.get(id);
    return active(item) ? item : undefined;
  }
  async GetItems(ids: readonly string[]) {
    const records = await this.items.bulkGet([...new Set(ids)]);
    const byId = new Map(records.filter(active).map((item) => [item.id, item]));
    return ids.map((id) => byId.get(id)).filter(active);
  }
  InsertItem(item: InventoryItem) {
    return this.items.add(item);
  }
  SaveItem(item: InventoryItem) {
    return this.items.put(item);
  }
  GetMovement(id: string) {
    return this.movements.get(id);
  }
  async NextTimestamp(updatedAt?: string) {
    const latest = await this.movements.orderBy("createdAt").last();
    const now = Math.max(Date.now(), updatedAt ? Date.parse(updatedAt) : 0);
    return new Date(
      latest ? Math.max(now, Date.parse(latest.createdAt) + 1) : now
    ).toISOString();
  }
  AppendMovement(movement: StockMovement) {
    return this.movements.add(movement);
  }
  ListMovements(filter: MovementFilter) {
    const { inventoryItemId, type } = filter;
    const matchesType = (movement: StockMovement) =>
      type === undefined || movement.type === type;
    if (inventoryItemId !== undefined) {
      return this.movements
        .where("inventoryItemId")
        .equals(inventoryItemId)
        .filter(matchesType)
        .reverse()
        .sortBy("createdAt");
    }
    return this.movements
      .orderBy("createdAt")
      .reverse()
      .filter(matchesType)
      .toArray();
  }
  ListSlots() {
    return this.slots.orderBy("normalizedName").toArray();
  }
  GetSlot(id: string) {
    return this.slots.get(id);
  }
  FindSlot(normalizedName: string) {
    return this.slots.get({ normalizedName });
  }
  SaveSlot(slot: BomSlot) {
    return this.slots.put(slot);
  }
  async SlotInUse(id: string) {
    return Boolean(
      await this.items.where("defaultSlotId").equals(id).filter(active).first()
    );
  }
  DeleteSlot(id: string) {
    return this.slots.delete(id);
  }
}
