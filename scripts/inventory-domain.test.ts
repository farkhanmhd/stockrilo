import { afterEach, expect, test } from "bun:test";
import { calculateAdjustment } from "../src/modules/inventory/inventory.client";
import {
  closeDatabases,
  data,
  fixture,
  itemInput,
  sessionId,
} from "./inventory-fixture";

afterEach(closeDatabases);

test("a corrected deduction preview matches the single movement after reopening", async () => {
  const { client, database, indexedDB } = await fixture();
  const item = data(await client.CreateInventoryItem(sessionId, itemInput));
  const history = data(await client.ListStockMovements(sessionId));
  const input = {
    operation: "deduct",
    unit: "L",
    reason: "expired",
    quantity: "0.6",
    requestId: "deduction",
  } as const;
  const overdraw = {
    status: "insufficientStock",
    available: 500,
    baseUnit: "ml",
  } as const;
  expect(calculateAdjustment(item, input)).toEqual(overdraw);
  expect(await client.AdjustStock(sessionId, item.id, input)).toEqual(overdraw);
  expect(data(await client.ListInventoryItems(sessionId))).toEqual([item]);
  expect(data(await client.ListStockMovements(sessionId))).toEqual(history);

  const corrected = { ...input, quantity: "0,5" };
  const preview = data(calculateAdjustment(item, corrected));
  expect(preview).toEqual({ balance: 0, delta: -500, type: "expired" });
  expect(item.quantityOnHand).toBe(500);
  const updated = data(await client.AdjustStock(sessionId, item.id, corrected));
  expect(updated.quantityOnHand).toBe(preview.balance);
  database.close();
  const { client: reopened } = await fixture(indexedDB);
  expect(data(await reopened.ListInventoryItems(sessionId))).toEqual([updated]);
  expect(data(await reopened.ListStockMovements(sessionId))).toEqual([
    expect.objectContaining({ ...preview, id: input.requestId }),
    ...history,
  ]);
});

test.each(["add", "set"] as const)(
  "stock preview and save both reject a deduction reason for %s",
  async (operation) => {
    const { client } = await fixture();
    const item = data(await client.CreateInventoryItem(sessionId, itemInput));
    const input = {
      operation,
      quantity: "1",
      unit: "L",
      reason: "expired",
    } as const;
    expect(calculateAdjustment(item, input)).toEqual({ status: "invalid" });
    expect(
      await client.AdjustStock(sessionId, item.id, {
        ...input,
        requestId: "invalid",
      })
    ).toEqual({ status: "invalid" });
    expect(data(await client.ListInventoryItems(sessionId))).toEqual([item]);
    expect(data(await client.ListStockMovements(sessionId))).toHaveLength(1);
  }
);

test("creates canonical stock and edits metadata without changing stock or its snapshot", async () => {
  const { client } = await fixture();
  const item = data(await client.CreateInventoryItem(sessionId, itemInput));
  expect(item).toMatchObject({
    quantityOnHand: 500,
    minimumStock: 100,
    baseUnit: "ml",
    displayUnit: "L",
    kind: "ingredient",
  });
  const history = data(await client.ListStockMovements(sessionId));
  expect(history).toHaveLength(1);
  expect(history[0]).toMatchObject({
    inventoryItemId: item.id,
    itemName: "Milk",
    type: "initial",
    balance: 500,
    delta: 500,
    actorId: "merchant",
    baseUnit: "ml",
    createdAt: item.createdAt,
  });
  const updated = data(
    await client.UpdateInventoryItem(sessionId, item.id, {
      displayUnit: "ml",
      name: " Oat milk ",
      category: " Plant ",
    })
  );
  expect(updated).toMatchObject({
    ...item,
    displayUnit: "ml",
    name: "Oat milk",
    category: "Plant",
    updatedAt: expect.any(String),
  });
  const changed = data(
    await client.UpdateInventoryItem(sessionId, item.id, {
      displayUnit: "L",
      minimumStock: "0,25",
    })
  );
  expect(changed.minimumStock).toBe(250);
  expect(data(await client.GetInventoryItemById(sessionId, item.id))).toEqual(
    changed
  );
  expect(data(await client.ListStockMovements(sessionId))).toEqual(history);
});

test.each([
  { name: " " },
  { requestId: "" },
  { initialStock: -1 },
  { minimumStock: "-1" },
  { initialStock: "1,2.3" },
  { displayUnit: "pcs" as const, initialStock: 0.5, minimumStock: 0 },
])("invalid creation %j leaves items and ledger empty", async (patch) => {
  const { client } = await fixture();
  expect(
    (await client.CreateInventoryItem(sessionId, { ...itemInput, ...patch }))
      .status
  ).toBe("invalid");
  expect(data(await client.ListInventoryItems(sessionId))).toEqual([]);
  expect(data(await client.ListStockMovements(sessionId))).toEqual([]);
});

test("invalid metadata and missing slot references leave the item unchanged", async () => {
  const { client } = await fixture();
  const missing = { defaultSlotId: "absent" };
  expect(
    (await client.CreateInventoryItem(sessionId, { ...itemInput, ...missing }))
      .status
  ).toBe("notFound");
  const item = data(await client.CreateInventoryItem(sessionId, itemInput));
  const edit = (patch: Parameters<typeof client.UpdateInventoryItem>[2]) =>
    client.UpdateInventoryItem(sessionId, item.id, patch);
  expect((await edit(missing)).status).toBe("notFound");
  expect((await edit({ displayUnit: "kg" })).status).toBe("invalid");
  expect((await edit({ minimumStock: -1 })).status).toBe("invalid");
  const stockPatch = { name: "Changed", quantityOnHand: 1 };
  expect((await edit(stockPatch)).status).toBe("invalid");
  expect(data(await client.ListInventoryItems(sessionId))).toEqual([item]);
  expect(data(await client.ListStockMovements(sessionId))).toHaveLength(1);
});

test("soft deletion preserves history and batch reads skip missing items in caller order", async () => {
  const { client, database } = await fixture();
  const first = data(await client.CreateInventoryItem(sessionId, itemInput));
  const second = data(
    await client.CreateInventoryItem(sessionId, {
      ...itemInput,
      name: "Tea",
      requestId: "tea",
      initialStock: 0,
    })
  );
  const batch = () =>
    client.GetInventoryItemsByIds(sessionId, [
      second.id,
      "missing",
      first.id,
      second.id,
    ]);
  expect(data(await batch())).toEqual([second, first, second]);
  expect(data(await client.GetInventoryItemsByIds(sessionId, []))).toEqual([]);
  const history = data(await client.ListStockMovements(sessionId));
  expect(history[0]).toMatchObject({ type: "initial", balance: 0, delta: 0 });
  data(await client.DeleteInventoryItem(sessionId, first.id));
  expect(
    (await database.table("inventoryItems").get(first.id)).deletedAt
  ).toEqual(expect.any(String));
  expect(data(await batch())).toEqual([second, second]);
  expect(data(await client.ListInventoryItems(sessionId))).toEqual([second]);
  expect((await client.GetInventoryItemById(sessionId, first.id)).status).toBe(
    "notFound"
  );
  expect(
    (await client.UpdateInventoryItem(sessionId, first.id, { name: "Gone" }))
      .status
  ).toBe("notFound");
  expect((await client.DeleteInventoryItem(sessionId, first.id)).status).toBe(
    "notFound"
  );
  expect(
    (
      await client.AdjustStock(sessionId, first.id, {
        requestId: "late",
        unit: "ml",
        operation: "add",
        quantity: 1,
      })
    ).status
  ).toBe("notFound");
  expect(data(await client.ListStockMovements(sessionId))).toEqual(history);
});

test.each(["", "   ", "_-_", "milk!"])(
  "rejects invalid slot %j without saving it",
  async (name) => {
    const { client } = await fixture();
    expect((await client.CreateBomSlot(sessionId, name)).status).toBe(
      "invalid"
    );
    expect(data(await client.ListBomSlots(sessionId))).toEqual([]);
  }
);

test("slot names are unique after normalization on both create and rename", async () => {
  const { client } = await fixture();
  const milk = data(await client.CreateBomSlot(sessionId, "  Milk  Base "));
  const coffee = data(await client.CreateBomSlot(sessionId, "Coffee"));
  expect(milk.name).toBe("milk_base");
  expect((await client.CreateBomSlot(sessionId, "MILK-base")).status).toBe(
    "duplicate"
  );
  expect(
    (await client.UpdateBomSlot(sessionId, coffee.id, "Milk_Base")).status
  ).toBe("duplicate");
  expect(
    (await client.UpdateBomSlot(sessionId, "missing", "Other")).status
  ).toBe("notFound");
  expect(data(await client.ListBomSlots(sessionId))).toEqual([coffee, milk]);
});

test("renaming preserves slot references and deletion waits for the last active user", async () => {
  const { client } = await fixture();
  const slot = data(await client.CreateBomSlot(sessionId, "milk"));
  const first = data(
    await client.CreateInventoryItem(sessionId, {
      ...itemInput,
      defaultSlotId: slot.id,
    })
  );
  const second = data(
    await client.CreateInventoryItem(sessionId, {
      ...itemInput,
      requestId: "soy",
      name: "Soy",
    })
  );
  data(
    await client.UpdateInventoryItem(sessionId, second.id, {
      defaultSlotId: slot.id,
    })
  );
  const renamed = data(
    await client.UpdateBomSlot(sessionId, slot.id, "Milk Base")
  );
  expect(renamed).toMatchObject({ id: slot.id, name: "milk_base" });
  expect(data(await client.GetInventoryItemById(sessionId, first.id))).toEqual(
    first
  );
  data(
    await client.UpdateInventoryItem(sessionId, second.id, {
      defaultSlotId: null,
    })
  );
  expect((await client.DeleteBomSlot(sessionId, slot.id)).status).toBe("inUse");
  expect(data(await client.ListBomSlots(sessionId))).toEqual([renamed]);
  data(await client.DeleteInventoryItem(sessionId, first.id));
  data(await client.DeleteBomSlot(sessionId, slot.id));
  expect(data(await client.ListBomSlots(sessionId))).toEqual([]);
  expect((await client.DeleteBomSlot(sessionId, slot.id)).status).toBe(
    "notFound"
  );
});

test("a stale session cannot read or mutate any inventory resource", async () => {
  const { client } = await fixture();
  const item = data(await client.CreateInventoryItem(sessionId, itemInput));
  const slot = data(await client.CreateBomSlot(sessionId, "milk"));
  const stale = "revoked";
  const results = await Promise.all([
    client.ListInventoryItems(stale),
    client.GetInventoryItemById(stale, item.id),
    client.GetInventoryItemsByIds(stale, [item.id]),
    client.CreateInventoryItem(stale, { ...itemInput, requestId: "other" }),
    client.UpdateInventoryItem(stale, item.id, { name: "Changed" }),
    client.DeleteInventoryItem(stale, item.id),
    client.AdjustStock(stale, item.id, {
      operation: "add",
      unit: "ml",
      quantity: 1,
      requestId: "extra",
    }),
    client.ListStockMovements(stale),
    client.ListBomSlots(stale),
    client.CreateBomSlot(stale, "tea"),
    client.UpdateBomSlot(stale, slot.id, "tea"),
    client.DeleteBomSlot(stale, slot.id),
  ]);
  for (const result of results) {
    expect(result).toEqual({ status: "signedOut" });
  }
  expect(data(await client.ListInventoryItems(sessionId))).toEqual([item]);
  expect(data(await client.ListBomSlots(sessionId))).toEqual([slot]);
  expect(data(await client.ListStockMovements(sessionId))).toHaveLength(1);
});
