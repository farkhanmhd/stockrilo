import { afterEach, expect, spyOn, test } from "bun:test";
import Dexie from "dexie";
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { StockriloDatabase } from "../src/db/database";
import { createModifierGroupSchema } from "../src/modules/modifiers/internal/modifiers.model";
import type { CreateModifierGroupInput } from "../src/modules/modifiers/modifiers.client";
import { ModifiersClient } from "../src/modules/modifiers/modifiers.client";

const sessionId = "d8e7079b-e102-4044-9219-4c587b7c143f";
const input: CreateModifierGroupInput = {
  name: "Size",
  selection: "single",
  required: true,
};
const databases: Dexie[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) {
    db.close();
  }
});

async function fixture(indexedDB = new IDBFactory()) {
  const database = new StockriloDatabase("modifiers-test", {
    indexedDB,
    IDBKeyRange,
  });
  databases.push(database);
  await database.sessions.add({
    id: sessionId,
    userId: "merchant",
    locked: false,
    lastActivity: 1,
  });
  const client = new ModifiersClient(database);
  const create = (value: CreateModifierGroupInput) =>
    client.CreateModifierGroup(sessionId, value);
  const list = () => client.ListModifierGroups(sessionId);
  return { database, create, list };
}

test.each([
  { name: "" },
  { name: " \t\n" },
  { selection: "multi" },
  { selection: "" },
  { required: "false" },
  { required: null },
])("rejects malformed group values %j", (patch) => {
  expect(
    createModifierGroupSchema.safeParse({ ...input, ...patch }).success
  ).toBe(false);
});

test("trims the name while preserving internal spaces and case", () => {
  expect(
    createModifierGroupSchema.parse({ ...input, name: "  Sugar Level  " })
  ).toEqual({ ...input, name: "Sugar Level" });
});

test("blank names return invalid and leave the library unchanged", async () => {
  const { create, list } = await fixture();
  expect(await create({ ...input, name: " \t " })).toEqual({
    status: "invalid",
  });
  expect(await list()).toEqual([]);
});

test("persists every selection combination in creation order even with a fixed clock", async () => {
  const { database, create, list } = await fixture();
  const combinations: CreateModifierGroupInput[] = [
    input,
    { name: "Milk", selection: "single", required: false },
    { name: "Toppings", selection: "multiple", required: true },
    { name: "Extras", selection: "multiple", required: false },
  ];
  const clock = spyOn(Date, "now").mockReturnValue(Date.UTC(2026, 0, 1));
  try {
    const results = await Promise.all(
      combinations.map((group) =>
        create({ ...group, name: `  ${group.name}  ` })
      )
    );
    for (const result of results) {
      expect(result).toEqual({ status: "success" });
    }
  } finally {
    clock.mockRestore();
  }
  const groups = await list();
  expect(groups).toEqual(
    combinations.map((group) => ({
      ...group,
      id: expect.any(String),
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    }))
  );
  expect(new Set(groups.map((group) => group.createdAt)).size).toBe(
    combinations.length
  );
  for (const group of groups) {
    expect(group.updatedAt).toBe(group.createdAt);
  }
  database.close();
  await database.open();
  expect(await list()).toEqual(groups);
});

test("concurrent case variants create exactly one group", async () => {
  const { create, list } = await fixture();
  const results = await Promise.all([
    create(input),
    create({ ...input, name: " sIZe ", required: false }),
  ]);
  expect(results.map((result) => result.status).sort()).toEqual([
    "duplicate",
    "success",
  ]);
  expect(await list()).toHaveLength(1);
});

test("rejects an equivalent decomposed Unicode name without replacing the original", async () => {
  const { create, list } = await fixture();
  expect(await create({ ...input, name: "Café" })).toEqual({
    status: "success",
  });
  const before = await list();
  expect(await create({ ...input, name: " CAFE\u0301 " })).toEqual({
    status: "duplicate",
  });
  expect(await list()).toEqual(before);
});

test("expired sessions cannot read or create groups", async () => {
  const { database, create, list } = await fixture();
  await database.sessions.clear();
  expect(await create(input)).toEqual({ status: "signedOut" });
  await expect(Promise.resolve(list())).rejects.toThrow("Signed out");
  expect(await database.table("modifierGroups").count()).toBe(0);
});

test("a malformed stored session blocks reads and writes until restored", async () => {
  const { database, create, list } = await fixture();
  expect(await create(input)).toEqual({ status: "success" });
  const before = await list();
  await database.table("sessions").update(sessionId, { locked: true });
  expect(await create({ ...input, name: "Extras" })).toEqual({
    status: "signedOut",
  });
  await expect(Promise.resolve(list())).rejects.toThrow("Signed out");
  await database.sessions.update(sessionId, { locked: false });
  expect(await list()).toEqual(before);
});

test("a failed write leaves no partial group and can be retried", async () => {
  const { database, create, list } = await fixture();
  const groups = database.table("modifierGroups");
  const fail = () => {
    throw new Error("write failed");
  };
  groups.hook("creating", fail);
  try {
    expect(await create(input)).toEqual({ status: "storageError" });
    expect(await list()).toEqual([]);
  } finally {
    groups.hook("creating").unsubscribe(fail);
  }
  expect(await create(input)).toEqual({ status: "success" });
  expect(await list()).toHaveLength(1);
});

test("version 5 upgrades preserve products and categories and start with no groups", async () => {
  const indexedDB = new IDBFactory();
  const previous = new Dexie("modifiers-test", { indexedDB, IDBKeyRange });
  databases.push(previous);
  previous.version(5).stores({
    settings: "id",
    users: "id, &username",
    sessions: "id",
    categories: "id, &normalizedName, position",
    products: "id, categoryId",
  });
  const category = {
    id: "coffee",
    name: "Coffee",
    position: 0,
    normalizedName: "COFFEE",
  };
  const product = {
    id: "latte",
    name: "Latte",
    categoryId: category.id,
    price: 3,
  };
  await previous.table("categories").add(category);
  await previous.table("products").add(product);
  previous.close();
  const { database, list, create } = await fixture(indexedDB);
  expect(database.verno).toBe(6);
  expect(await list()).toEqual([]);
  expect(await create(input)).toEqual({ status: "success" });
  expect(await database.table("categories").toArray()).toEqual([category]);
  expect(await database.table("products").toArray()).toEqual([product]);
});
