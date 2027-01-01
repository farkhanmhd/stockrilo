import { afterEach, expect, test } from "bun:test";
import Dexie from "dexie";
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { StockriloDatabase } from "../src/db/database";
import { InventoryClient } from "../src/modules/inventory/inventory.client";
import {
  closeDatabases,
  data,
  fixture,
  itemInput,
  sessionId,
} from "./inventory-fixture";

afterEach(closeDatabases);

const deduction = {
  requestId: "deduct",
  operation: "deduct",
  quantity: 150,
  unit: "ml",
  note: "Sample",
} as const;

function rejectMovement() {
  throw new Error("Movement insert failed");
}

test("v6 upgrade preserves each existing store and starts with empty inventory", async () => {
  const indexedDB = new IDBFactory();
  const previous = new Dexie("inventory-test", { indexedDB, IDBKeyRange });
  previous.version(6).stores({
    settings: "id",
    users: "id, &username",
    sessions: "id",
    categories: "id, &normalizedName, position",
    products: "id, categoryId",
    modifierGroups: "id, &normalizedName, createdAt",
  });
  const records = {
    settings: { id: "business", currency: "IDR" },
    users: { id: "owner", username: "admin" },
    sessions: {
      id: sessionId,
      userId: "owner",
      locked: false,
      lastActivity: 1,
    },
    categories: {
      id: "coffee",
      name: "Coffee",
      normalizedName: "COFFEE",
      position: 0,
    },
    products: {
      id: "latte",
      name: "Latte",
      categoryId: "coffee",
      price: 30_000,
    },
    modifierGroups: {
      id: "size",
      name: "Size",
      normalizedName: "SIZE",
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  };
  try {
    await Promise.all(
      Object.entries(records).map(([store, record]) =>
        previous.table(store).add(record)
      )
    );
  } finally {
    previous.close();
  }

  const database = new StockriloDatabase("inventory-test", {
    indexedDB,
    IDBKeyRange,
  });
  const client = new InventoryClient(database);
  try {
    expect(database.verno).toBeGreaterThanOrEqual(7);
    expect(data(await client.ListInventoryItems(sessionId))).toEqual([]);
    expect(data(await client.ListStockMovements(sessionId))).toEqual([]);
    expect(data(await client.ListBomSlots(sessionId))).toEqual([]);
    data(await client.CreateInventoryItem(sessionId, itemInput));
    const saved = await Promise.all(
      Object.entries(records).map(([store, record]) =>
        database.table(store).get(record.id)
      )
    );
    expect(saved).toEqual(Object.values(records));
  } finally {
    database.close();
  }
});

test("reopening retains slot links, balances, movement snapshots and request IDs", async () => {
  const { database, client, indexedDB } = await fixture();
  const slot = data(await client.CreateBomSlot(sessionId, "Milk Base"));
  const item = data(
    await client.CreateInventoryItem(sessionId, {
      ...itemInput,
      defaultSlotId: slot.id,
    })
  );
  const updated = data(await client.AdjustStock(sessionId, item.id, deduction));
  const history = data(await client.ListStockMovements(sessionId));
  expect(updated.quantityOnHand).toBe(350);
  expect(updated.defaultSlotId).toBe(slot.id);
  expect(history).toHaveLength(2);
  database.close();
  const { client: reopened } = await fixture(indexedDB);
  expect(await reopened.AdjustStock(sessionId, item.id, deduction)).toEqual({
    status: "duplicate",
  });
  expect(data(await reopened.ListInventoryItems(sessionId))).toEqual([updated]);
  expect(data(await reopened.ListBomSlots(sessionId))).toEqual([slot]);
  expect(data(await reopened.ListStockMovements(sessionId))).toEqual(history);
});

test("a failed initial movement rolls back creation and allows retrying the same request", async () => {
  const { database, client } = await fixture();
  const movements = database.table("stockMovements");
  movements.hook("creating", rejectMovement);
  try {
    expect(await client.CreateInventoryItem(sessionId, itemInput)).toEqual({
      status: "storageError",
    });
  } finally {
    movements.hook("creating").unsubscribe(rejectMovement);
  }
  expect(await database.table("inventoryItems").count()).toBe(0);
  expect(data(await client.ListStockMovements(sessionId))).toEqual([]);
  const item = data(await client.CreateInventoryItem(sessionId, itemInput));
  expect(data(await client.ListInventoryItems(sessionId))).toEqual([item]);
  expect(data(await client.ListStockMovements(sessionId))).toHaveLength(1);
});

test("a failed adjustment movement restores the full item and history before retry", async () => {
  const { database, client } = await fixture();
  const item = data(await client.CreateInventoryItem(sessionId, itemInput));
  const history = data(await client.ListStockMovements(sessionId));
  const movements = database.table("stockMovements");
  movements.hook("creating", rejectMovement);
  try {
    expect(await client.AdjustStock(sessionId, item.id, deduction)).toEqual({
      status: "storageError",
    });
  } finally {
    movements.hook("creating").unsubscribe(rejectMovement);
  }
  expect(data(await client.GetInventoryItemById(sessionId, item.id))).toEqual(
    item
  );
  expect(data(await client.ListStockMovements(sessionId))).toEqual(history);
  const retry = data(await client.AdjustStock(sessionId, item.id, deduction));
  expect(retry.quantityOnHand).toBe(350);
  expect(data(await client.ListStockMovements(sessionId))).toEqual([
    expect.objectContaining({
      id: deduction.requestId,
      delta: -150,
      balance: 350,
    }),
    ...history,
  ]);
});
