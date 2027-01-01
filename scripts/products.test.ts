import { afterEach, expect, test } from "bun:test";
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { StockriloDatabase } from "../src/db/database";
import { CategoriesClient } from "../src/modules/categories/categories.client";
import {
  createProductsClient,
  productPriceSchema,
} from "../src/modules/products/products.client";
import { createSettingsClient } from "../src/modules/settings/settings.client";

const sessionId = crypto.randomUUID();
const databases: StockriloDatabase[] = [];
afterEach(() => {
  for (const database of databases.splice(0)) {
    database.close();
  }
});

async function fixture() {
  const db = new StockriloDatabase("products-test", {
    indexedDB: new IDBFactory(),
    IDBKeyRange,
  });
  databases.push(db);
  await db.sessions.add({
    id: sessionId,
    userId: "employee",
    locked: false,
    lastActivity: 1,
  });
  const categories = new CategoriesClient(db);
  await categories.CreateCategory(sessionId, "Coffee");
  const [category] = await categories.ListActiveCategories(sessionId);
  const products = createProductsClient(db);
  const input = { categoryId: category.id, name: "  Latte  ", price: "0" };
  const list = () => products.ListProducts(sessionId);
  return { categories, db, input, products, list };
}

test.each([
  "",
  " ",
  "-0.01",
  "-1",
  "+3",
  "1.",
  "1,2.3",
  "2e3",
  "NaN",
  "Infinity",
  "0x10",
  "1.005",
  "0.001",
  "90071992547409.92",
  "90071992547409.90",
])("rejects malformed or imprecise USD price %j", (price) => {
  expect(productPriceSchema("USD").safeParse(price).success).toBe(false);
});

test("accepts zero, cents and exact currency boundaries", () => {
  const usd = productPriceSchema("USD");
  expect(usd.parse("0")).toBe(0);
  expect(usd.parse("000,01")).toBe(0.01);
  expect(usd.parse("1.15")).toBe(1.15);
  expect(usd.parse("90071992547409.91")).toBe(90_071_992_547_409.91);
  expect(productPriceSchema("JPY").parse("1")).toBe(1);
  expect(productPriceSchema("JPY").safeParse("1.0").success).toBe(false);
  expect(productPriceSchema("KWD").parse("1.005")).toBe(1.005);
  expect(productPriceSchema("KWD").safeParse("1.0005").success).toBe(false);
});

test("persists trimmed duplicate names and zero prices newest first, with category protection", async () => {
  const { categories, db, input, products, list } = await fixture();
  expect(await list()).toEqual([]);
  expect(await products.CreateProduct(sessionId, input)).toEqual({
    status: "success",
  });
  const [first] = await list();
  expect(first).toEqual({
    ...input,
    id: expect.any(String),
    name: "Latte",
    price: 0,
    createdAt: expect.any(String),
    updatedAt: first.createdAt,
  });
  // Ensure distinct timestamps even on clocks with millisecond precision.
  const past = new Date(0).toISOString();
  const earlier = { ...first, createdAt: past, updatedAt: past };
  await db.table("products").put(earlier);
  expect(
    await products.CreateProduct(sessionId, { ...input, price: "2,50" })
  ).toEqual({ status: "success" });
  db.close();
  await db.open();
  expect(await list()).toEqual([
    expect.objectContaining({ name: "Latte", price: 2.5 }),
    earlier,
  ]);
  expect(await categories.DeleteCategory(sessionId, input.categoryId)).toEqual({
    status: "inUse",
  });
  const [category] = await categories.ListCategories(sessionId);
  expect(category.productCount).toBe(2);
});

test("validates required fields and rereads currency before saving", async () => {
  const { db, input, products, list } = await fixture();
  await createSettingsClient(db).UpdateSettings({ currency: "JPY" });
  const patches = [
    { name: " \t " },
    { categoryId: "" },
    { price: "" },
    { price: "-1" },
    { price: "0.01" },
  ];
  const results = await Promise.all(
    patches.map((patch) =>
      products.CreateProduct(sessionId, { ...input, ...patch })
    )
  );
  for (const result of results) {
    expect(result).toEqual({ status: "invalid" });
  }
  expect(await list()).toEqual([]);
});

test("a category deactivated or deleted after selection cannot receive a product", async () => {
  const { categories, input, products, list } = await fixture();
  await categories.SetCategoryActive(sessionId, input.categoryId, false);
  expect(await categories.ListActiveCategories(sessionId)).toEqual([]);
  expect(await products.CreateProduct(sessionId, input)).toEqual({
    status: "categoryUnavailable",
  });
  expect(await categories.DeleteCategory(sessionId, input.categoryId)).toEqual({
    status: "success",
  });
  expect(await products.CreateProduct(sessionId, input)).toEqual({
    status: "categoryUnavailable",
  });
  expect(await list()).toEqual([]);
});

test("an expired session cannot read or write products", async () => {
  const { db, products, input, list } = await fixture();
  await db.sessions.clear();
  expect(await products.CreateProduct(sessionId, input)).toEqual({
    status: "signedOut",
  });
  await expect(Promise.resolve(list())).rejects.toThrow("Signed out");
  expect(await db.table("products").count()).toBe(0);
});

test("a failed insert rolls back and retry succeeds once", async () => {
  const { db, products, input, list } = await fixture();
  const table = db.table("products");
  const fail = () => {
    throw new Error("write failed");
  };
  table.hook("creating", fail);
  expect(await products.CreateProduct(sessionId, input)).toEqual({
    status: "storageError",
  });
  expect(await list()).toEqual([]);
  table.hook("creating").unsubscribe(fail);
  expect(await products.CreateProduct(sessionId, input)).toEqual({
    status: "success",
  });
  expect(await list()).toHaveLength(1);
});

test("rapid saves keep independent products and exact category counts", async () => {
  const { products, input, list } = await fixture();
  const results = await Promise.all(
    ["A", "B", "C"].map((name) =>
      products.CreateProduct(sessionId, { ...input, name })
    )
  );
  expect(results.map((result) => result.status)).toEqual([
    "success",
    "success",
    "success",
  ]);
  expect((await list()).map((product) => product.name).sort()).toEqual([
    "A",
    "B",
    "C",
  ]);
  expect(
    (await products.CountByCategory([input.categoryId])).get(input.categoryId)
  ).toBe(3);
});
