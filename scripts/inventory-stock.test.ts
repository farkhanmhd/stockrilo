import { afterEach, expect, spyOn, test } from "bun:test";
import type { AdjustStockInput } from "../src/modules/inventory/inventory.client";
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
  unit: "ml",
  quantity: 300,
} satisfies AdjustStockInput;

async function stocked() {
  const { client, indexedDB } = await fixture();
  const item = data(await client.CreateInventoryItem(sessionId, itemInput));
  const adjust = (input: AdjustStockInput) =>
    client.AdjustStock(sessionId, item.id, input);
  const read = async () =>
    data(await client.GetInventoryItemById(sessionId, item.id));
  const history = async () => data(await client.ListStockMovements(sessionId));
  return { client, indexedDB, item, adjust, read, history };
}

test("rejects one thousandth over the balance and permits retrying the exact amount", async () => {
  const { adjust, read, item, history } = await stocked();
  const before = await history();
  expect(await adjust({ ...deduction, quantity: "500,001" })).toEqual({
    status: "insufficientStock",
    available: 500,
    baseUnit: "ml",
  });
  expect(await read()).toEqual(item);
  expect(await history()).toEqual(before);
  expect(
    data(await adjust({ ...deduction, quantity: 500 })).quantityOnHand
  ).toBe(0);
  expect((await read()).quantityOnHand).toBe(0);
  expect(await history()).toEqual([
    expect.objectContaining({ delta: -500, balance: 0, type: "adjustment" }),
    ...before,
  ]);
});

const rejected: [Partial<AdjustStockInput>, "invalid" | "noChange"][] = [
  [{ operation: "set", quantity: 500 }, "noChange"],
  [{ operation: "add", quantity: 0 }, "noChange"],
  [{ quantity: 0 }, "noChange"],
  [{ quantity: -1 }, "invalid"],
  [{ quantity: "0.0001" }, "invalid"],
  [{ quantity: "1,2,3" }, "invalid"],
  [{ unit: "g" }, "invalid"],
  [{ operation: "add", reason: "expired" }, "invalid"],
  [{ requestId: " " }, "invalid"],
];
test.each(rejected)(
  "rejects %j with %s and preserves the ledger",
  async (patch, status) => {
    const { adjust, history, read, item } = await stocked();
    const before = await history();
    expect(await adjust({ ...deduction, ...patch })).toEqual({ status });
    expect(await read()).toEqual(item);
    expect(await history()).toEqual(before);
  }
);

test("records exact signed deltas, actor, snapshots, and deduction reasons newest first", async () => {
  const { client, item, adjust, history, read } = await stocked();
  data(
    await adjust({
      ...deduction,
      operation: "add",
      unit: "L",
      quantity: "0,000001",
      requestId: "add",
    })
  );
  data(
    await client.UpdateInventoryItem(sessionId, item.id, { name: "Fresh milk" })
  );
  data(
    await adjust({
      ...deduction,
      reason: "damaged",
      quantity: 0.002,
      note: "  spill  ",
    })
  );
  data(
    await adjust({
      ...deduction,
      reason: "expired",
      quantity: 1,
      requestId: "expiry",
    })
  );
  data(
    await adjust({
      ...deduction,
      operation: "set",
      quantity: 510,
      requestId: "count",
    })
  );
  data(
    await adjust({
      ...deduction,
      operation: "set",
      quantity: 0,
      requestId: "empty",
    })
  );
  expect((await read()).quantityOnHand).toBe(0);
  const records = await history();
  expect(
    records.map(({ type, delta, balance, itemName }) => [
      type,
      delta,
      balance,
      itemName,
    ])
  ).toEqual([
    ["adjustment", -510, 0, "Fresh milk"],
    ["adjustment", 11.001, 510, "Fresh milk"],
    ["expired", -1, 498.999, "Fresh milk"],
    ["damaged", -0.002, 499.999, "Fresh milk"],
    ["addition", 0.001, 500.001, "Milk"],
    ["initial", 500, 500, "Milk"],
  ]);
  expect(records[3]?.note).toBe("spill");
  for (const record of records) {
    expect(record).toMatchObject({
      actorId: "merchant",
      inventoryItemId: item.id,
      baseUnit: "ml",
    });
  }
  const times = records.map((record) => Date.parse(record.createdAt));
  expect(times).toEqual([...new Set(times)].sort((a, b) => b - a));
  data(
    await client.CreateInventoryItem(sessionId, {
      ...itemInput,
      requestId: "other",
    })
  );
  expect(
    data(
      await client.ListStockMovements(sessionId, { inventoryItemId: item.id })
    )
  ).toEqual(records);
  const filtered = data(
    await client.ListStockMovements(sessionId, {
      inventoryItemId: item.id,
      type: "initial",
    })
  );
  expect(filtered).toEqual(records.slice(-1));
  expect(
    data(await client.ListStockMovements(sessionId, { type: "adjustment" }))
  ).toEqual(records.slice(0, 2));
  expect(
    data(
      await client.ListStockMovements(sessionId, { inventoryItemId: "missing" })
    )
  ).toEqual([]);
});

test("two connections cannot both deduct against the original balance", async () => {
  const { indexedDB, adjust, item, history, read } = await stocked();
  const other = await fixture(indexedDB);
  const results = await Promise.all([
    adjust(deduction),
    other.client.AdjustStock(sessionId, item.id, {
      ...deduction,
      requestId: "second",
    }),
  ]);
  expect(results).toContainEqual({
    status: "insufficientStock",
    available: 200,
    baseUnit: "ml",
  });
  expect(results.filter((result) => result.status === "success")).toHaveLength(
    1
  );
  expect((await read()).quantityOnHand).toBe(200);
  expect((await history()).map((record) => record.balance)).toEqual([200, 500]);
});

test("rapid adjustments and a metadata edit preserve every committed change", async () => {
  const { client, item, adjust, history, read } = await stocked();
  const adds = Array.from({ length: 10 }, (_, index) =>
    adjust({
      ...deduction,
      operation: "add",
      quantity: 0.1,
      requestId: String(index),
    })
  );
  const results = await Promise.all([
    ...adds,
    client.UpdateInventoryItem(sessionId, item.id, { category: "Cold" }),
  ]);
  for (const result of results) {
    expect(result.status).toBe("success");
  }
  expect(await read()).toMatchObject({ category: "Cold", quantityOnHand: 501 });
  expect((await history()).map((record) => record.balance)).toEqual(
    Array.from({ length: 11 }, (_, index) => (5010 - index) / 10)
  );
});

test("simultaneous retries create one item and apply one adjustment per request ID", async () => {
  const { client } = await fixture();
  const create = () => client.CreateInventoryItem(sessionId, itemInput);
  const created = await Promise.all([create(), create()]);
  expect(created.map((result) => result.status).sort()).toEqual([
    "duplicate",
    "success",
  ]);
  const items = data(await client.ListInventoryItems(sessionId));
  expect(items).toHaveLength(1);
  const [item] = items;
  if (!item) {
    throw new Error("Missing created item");
  }
  const adjust = () => client.AdjustStock(sessionId, item.id, deduction);
  const adjusted = await Promise.all([adjust(), adjust()]);
  expect(adjusted.map((result) => result.status).sort()).toEqual([
    "duplicate",
    "success",
  ]);
  expect(
    data(await client.GetInventoryItemById(sessionId, item.id)).quantityOnHand
  ).toBe(200);
  expect(
    data(await client.ListStockMovements(sessionId)).map((record) => record.id)
  ).toEqual(["deduct", "initial"]);
});

test("item and slot timestamps stay ordered across clock rollbacks and tied movements", async () => {
  const { client, database } = await fixture();
  const start = Date.UTC(2099, 0, 1);
  const clock = spyOn(Date, "now").mockReturnValue(start);
  try {
    const item = data(await client.CreateInventoryItem(sessionId, itemInput));
    const slot = data(await client.CreateBomSlot(sessionId, "Milk"));
    clock.mockReturnValue(start - 1000);
    const renamed = data(
      await client.UpdateBomSlot(sessionId, slot.id, "Dairy")
    );
    expect(Date.parse(renamed.updatedAt)).toBeGreaterThanOrEqual(
      Date.parse(slot.createdAt)
    );
    const edited = data(
      await client.UpdateInventoryItem(sessionId, item.id, { name: "Soy" })
    );
    expect(Date.parse(edited.updatedAt)).toBeGreaterThanOrEqual(
      Date.parse(item.createdAt)
    );
    clock.mockReturnValue(start + 5000);
    const later = data(
      await client.UpdateInventoryItem(sessionId, item.id, { name: "Soy milk" })
    );
    expect(Date.parse(later.updatedAt)).toBe(start + 5000);
    clock.mockReturnValue(start);
    const adjusted = data(
      await client.AdjustStock(sessionId, item.id, deduction)
    );
    expect(Date.parse(adjusted.updatedAt)).toBeGreaterThanOrEqual(
      Date.parse(later.updatedAt)
    );
    const updated = data(
      await client.AdjustStock(sessionId, item.id, {
        ...deduction,
        operation: "add",
        requestId: "return",
      })
    );
    expect(Date.parse(updated.updatedAt)).toBeGreaterThan(
      Date.parse(adjusted.updatedAt)
    );
    data(await client.DeleteInventoryItem(sessionId, item.id));
    const deleted = await database.table("inventoryItems").get(item.id);
    expect(Date.parse(deleted.deletedAt)).toBeGreaterThanOrEqual(
      Date.parse(updated.updatedAt)
    );
    expect(deleted.updatedAt).toBe(deleted.deletedAt);
  } finally {
    clock.mockRestore();
  }
});
