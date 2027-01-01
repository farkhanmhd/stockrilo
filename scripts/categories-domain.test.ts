import { afterEach, expect, test } from "bun:test";
import Dexie from "dexie";
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { StockriloDatabase } from "../src/db/database";
import {
  CategoriesClient,
  categoryNameSchema,
} from "../src/modules/categories/categories.client";

const session = {
  id: crypto.randomUUID(),
  userId: "employee",
  lastActivity: 1,
  locked: false,
} as const;
const sid = session.id;
const databases: Dexie[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) {
    db.close();
  }
});

function database() {
  const options = { indexedDB: new IDBFactory(), IDBKeyRange };
  const db = new StockriloDatabase("categories-test", options);
  databases.push(db);
  return { db, options, client: new CategoriesClient(db) };
}

async function fixture(...names: string[]) {
  const setup = database();
  await setup.db.sessions.add(session);
  const created = await Promise.all(
    names.map((name) => setup.client.CreateCategory(sid, name))
  );
  if (created.some((result) => result.status !== "success")) {
    throw new Error("Unable to seed category fixtures");
  }
  const list = () => setup.client.ListCategories(sid);
  return { ...setup, list, rows: await list() };
}

test.each(["", " ", "\t\n"])("rejects blank category %j", (name) => {
  expect(categoryNameSchema.safeParse(name).success).toBe(false);
});

test("accepts one character with surrounding spaces", () => {
  expect(categoryNameSchema.parse(" A ")).toBe("A");
});

test("version three upgrades preserve settings, accounts and the session without seeding categories", async () => {
  const { db, client, options } = database();
  const legacy = new Dexie(db.name, options);
  databases.push(legacy);
  legacy
    .version(3)
    .stores({ settings: "id", users: "id, &username", sessions: "id" });
  const settings = { id: "default", businessName: "Toko" };
  const account = { id: session.userId, username: "staff" };
  await legacy.table("settings").put(settings);
  await legacy.table("users").put(account);
  await legacy.table("sessions").put(session);
  legacy.close();
  expect(await client.ListCategories(sid)).toEqual([]);
  expect(db.verno).toBe(6);
  expect(await db.table<typeof settings>("settings").toArray()).toEqual([
    settings,
  ]);
  expect(await db.table("users").toArray()).toEqual([account]);
  expect(await db.sessions.toArray()).toEqual([session]);
});

test("new businesses start empty, reject whitespace and persist trimmed active categories", async () => {
  const { db, client, rows, list } = await fixture();
  expect(rows).toEqual([]);
  expect(await client.CreateCategory(sid, "  ")).toEqual({ status: "invalid" });
  expect(await list()).toEqual([]);
  await client.CreateCategory(sid, "  Kopi Susu  ");
  const [first] = await list();
  expect(first).toEqual({
    name: "Kopi Susu",
    id: expect.any(String),
    position: 0,
    active: true,
    productCount: 0,
  });
  db.close();
  await db.open();
  expect(await list()).toEqual([first]);
});

test.each([true, false])(
  "a duplicate ignores case and whitespace when active is %j",
  async (active) => {
    const {
      client,
      list,
      rows: [first],
    } = await fixture("Éclair");
    await client.SetCategoryActive(sid, first.id, active);
    expect(await client.CreateCategory(sid, "  ÉCLAIR ")).toEqual({
      status: "duplicate",
    });
    expect(await list()).toEqual([{ ...first, active }]);
  }
);

test("two connections racing to append cannot duplicate names or positions", async () => {
  const { client, list, db, options } = await fixture();
  const peer = new StockriloDatabase(db.name, options);
  databases.push(peer);
  const other = new CategoriesClient(peer);
  await peer.open();
  const results = await Promise.all([
    client.CreateCategory(sid, "A"),
    other.CreateCategory(sid, " a "),
    client.CreateCategory(sid, "B"),
  ]);
  expect(results.map((result) => result.status).sort()).toEqual([
    "duplicate",
    "success",
    "success",
  ]);
  const rows = await list();
  expect(rows.map((row) => row.position)).toEqual([0, 1]);
  expect(rows.map((row) => row.name.toLowerCase()).sort()).toEqual(["a", "b"]);
});

test("moving either endpoint out of bounds leaves the list unchanged", async () => {
  const { client, rows, list } = await fixture("A", "B");
  expect(await client.MoveCategory(sid, rows[0].id, "up")).toEqual({
    status: "success",
  });
  expect(await client.MoveCategory(sid, rows[1].id, "down")).toEqual({
    status: "success",
  });
  expect(await list()).toEqual(rows);
});

test("moves use the latest order, preserve visibility and survive reopening", async () => {
  const {
    db,
    client,
    rows: [a, b, c],
    list,
  } = await fixture("A", "B", "C");
  await client.SetCategoryActive(sid, b.id, false);
  await Promise.all([
    client.MoveCategory(sid, a.id, "down"),
    client.MoveCategory(sid, a.id, "down"),
  ]);
  await client.MoveCategory(sid, c.id, "up");
  db.close();
  await db.open();
  const order = [
    { ...c, position: 0 },
    { ...b, active: false },
    { ...a, position: 2 },
  ];
  expect(await list()).toEqual(order);
  expect(await client.ListActiveCategories(sid)).toEqual([order[0], order[2]]);
  await client.SetCategoryActive(sid, b.id, true);
  expect(await client.ListActiveCategories(sid)).toEqual([
    order[0],
    b,
    order[2],
  ]);
});

test("removing a category compacts positions, releases its name and allows an empty list", async () => {
  const {
    client,
    rows: [a, b, c],
    list,
  } = await fixture("A", "B", "C");
  expect(await client.DeleteCategory(sid, a.id)).toEqual({ status: "success" });
  expect(await list()).toEqual([
    { ...b, position: 0 },
    { ...c, position: 1 },
  ]);
  await client.DeleteCategory(sid, b.id);
  await client.DeleteCategory(sid, c.id);
  expect(await list()).toEqual([]);
  expect(await client.CreateCategory(sid, "A")).toEqual({ status: "success" });
  const [newA] = await list();
  expect(newA.position).toBe(0);
  expect(newA.id).not.toBe(a.id);
});

test("a deleted ID cannot change a remaining record", async () => {
  const {
    client,
    rows: [a, b],
    list,
  } = await fixture("A", "B");
  await client.DeleteCategory(sid, b.id);
  expect(await client.MoveCategory(sid, b.id, "up")).toEqual({
    status: "missing",
  });
  expect(await client.SetCategoryActive(sid, b.id, false)).toEqual({
    status: "missing",
  });
  expect(await client.DeleteCategory(sid, b.id)).toEqual({ status: "missing" });
  expect(await list()).toEqual([a]);
});

test("session replacement blocks reads and all writes by the previous session", async () => {
  const { db, client, rows } = await fixture("A", "B");
  const { id } = rows[0];
  await db.sessions.clear();
  const next = crypto.randomUUID();
  await db.sessions.add({ ...session, id: next });
  await expect(Promise.resolve(client.ListCategories(sid))).rejects.toThrow();
  await expect(client.ListActiveCategories(sid)).rejects.toThrow();
  const rejected = { status: "signedOut" } as const;
  expect(await client.CreateCategory(sid, "C")).toEqual(rejected);
  expect(await client.MoveCategory(sid, id, "down")).toEqual(rejected);
  expect(await client.SetCategoryActive(sid, id, false)).toEqual(rejected);
  expect(await client.DeleteCategory(sid, id)).toEqual(rejected);
  expect(await client.ListCategories(next)).toEqual(rows);
});

test("deletion reads current product counts even when the displayed count was zero", async () => {
  const {
    db,
    rows: [a, b],
  } = await fixture("A", "B");
  const counts = new Map<string, number>();
  const client = new CategoriesClient(db, () => Promise.resolve(counts));
  expect(await client.ListCategories(sid)).toEqual([a, b]);
  counts.set(a.id, 1);
  expect(await client.DeleteCategory(sid, a.id)).toEqual({ status: "inUse" });
  expect(await client.ListCategories(sid)).toEqual([
    { ...a, productCount: 1 },
    b,
  ]);
  counts.set(a.id, 0);
  expect(await client.DeleteCategory(sid, a.id)).toEqual({ status: "success" });
});

test("a newly linked product blocks deactivation until the category is empty", async () => {
  const {
    db,
    client,
    rows: [a, b],
    list,
  } = await fixture("A", "B");
  const products = db.table("products");
  await products.add({ id: "one", categoryId: a.id });
  expect(await client.SetCategoryActive(sid, a.id, false)).toEqual({
    status: "inUse",
  });
  expect(await list()).toEqual([{ ...a, productCount: 1 }, b]);
  await products.delete("one");
  expect(await client.SetCategoryActive(sid, a.id, false)).toEqual({
    status: "success",
  });
  expect(await list()).toEqual([{ ...a, active: false }, b]);
});

test("a hidden category with legacy product links can still be reactivated", async () => {
  const {
    db,
    client,
    rows: [a],
    list,
  } = await fixture("A");
  await client.SetCategoryActive(sid, a.id, false);
  await db.table("products").add({ id: "one", categoryId: a.id });
  expect(await client.SetCategoryActive(sid, a.id, true)).toEqual({
    status: "success",
  });
  expect(await list()).toEqual([{ ...a, productCount: 1 }]);
});

test("failed usage lookup prevents deactivation and deletion", async () => {
  const { db, rows, list } = await fixture("A");
  const client = new CategoriesClient(db, () =>
    Promise.reject(new Error("Unavailable"))
  );
  expect(await client.SetCategoryActive(sid, rows[0].id, false)).toEqual({
    status: "storageError",
  });
  expect(await client.DeleteCategory(sid, rows[0].id)).toEqual({
    status: "storageError",
  });
  expect(await list()).toEqual(rows);
});

test("failed position updates roll back the preceding delete", async () => {
  const { db, client, rows, list } = await fixture("A", "B");
  const fail = () => {
    throw new Error("Write failed");
  };
  const updating = db.table("categories").hook("updating");
  updating.subscribe(fail);
  try {
    expect(await client.DeleteCategory(sid, rows[0].id)).toEqual({
      status: "storageError",
    });
    expect(await list()).toEqual(rows);
  } finally {
    updating.unsubscribe(fail);
  }
  expect(await client.DeleteCategory(sid, rows[0].id)).toEqual({
    status: "success",
  });
  expect(await list()).toEqual([{ ...rows[1], position: 0 }]);
});

test.each([
  ["Straße", "STRASSE"],
  ["Straße", "STRAẞE"],
  ["ος", "οσ"],
  ["Café", "CAFE\u0301"],
])("rejects case variants of %s including %s", async (name, variant) => {
  const { client, rows, list } = await fixture(name);
  expect(await client.CreateCategory(sid, variant)).toEqual({
    status: "duplicate",
  });
  expect(await list()).toEqual(rows);
});

test("distinct accents remain separate categories", async () => {
  const { client, list } = await fixture("Café");
  expect(await client.CreateCategory(sid, "Cafe")).toEqual({
    status: "success",
  });
  expect(await list()).toHaveLength(2);
});

test("stored product references block deletion until the last product is removed", async () => {
  const {
    db,
    client,
    rows: [a, b],
    list,
  } = await fixture("A", "B");
  const products = db.table<{ id: string; categoryId: string }, string>(
    "products"
  );
  await products.bulkAdd([
    { id: "one", categoryId: a.id },
    { id: "two", categoryId: a.id },
  ]);
  db.close();
  await db.open();
  expect(await list()).toEqual([{ ...a, productCount: 2 }, b]);
  await products.delete("one");
  expect(await client.DeleteCategory(sid, a.id)).toEqual({ status: "inUse" });
  expect(await list()).toEqual([{ ...a, productCount: 1 }, b]);
  await products.delete("two");
  expect(await client.DeleteCategory(sid, a.id)).toEqual({ status: "success" });
  expect(await list()).toEqual([{ ...b, position: 0 }]);
});

test("version four preserves hidden categories and starts with no products", async () => {
  const { db, client, options } = database();
  const legacy = new Dexie(db.name, options);
  databases.push(legacy);
  legacy.version(4).stores({
    settings: "id",
    users: "id, &username",
    sessions: "id",
    categories: "id, &normalizedName, position",
  });
  const category = { id: "tea", name: "Tea", active: false, position: 0 };
  await legacy.table("sessions").put(session);
  await legacy
    .table("categories")
    .put({ ...category, normalizedName: "TEA", createdAt: 1, updatedAt: 1 });
  legacy.close();
  expect(await client.ListCategories(sid)).toEqual([
    { ...category, productCount: 0 },
  ]);
  expect(await db.table("products").count()).toBe(0);
  expect(await client.CreateCategory(sid, "tea")).toEqual({
    status: "duplicate",
  });
});
