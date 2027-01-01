import { afterEach, expect, test } from "bun:test";
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { StockriloDatabase } from "../src/db/database";
import { CategoriesClient } from "../src/modules/categories/categories.client";
import {
  createProductsClient,
  productImageSchema,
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

const maxImageBytes = 5 * 1024 * 1024;
test.each([
  { type: "image/png", size: 1 },
  { type: "image/jpeg", size: maxImageBytes },
  { type: "image/webp", size: maxImageBytes - 1 },
])("accepts $type metadata with $size bytes", ({ type, size }) => {
  const image = new File([new Uint8Array(size)], "photo", { type });
  expect(productImageSchema.safeParse(image).success).toBe(true);
});

test.each([
  { type: "image/png", size: 0 },
  { type: "image/jpeg", size: maxImageBytes + 1 },
  { type: "image/svg+xml", size: 64 },
  { type: "text/plain", size: 128 },
])(
  "rejects $type with $size bytes without changing saved products or counts",
  async ({ type, size }) => {
    const { products, input, list, categories } = await fixture();
    expect(await products.CreateProduct(sessionId, input)).toEqual({
      status: "success",
    });
    const before = await list();
    const image = new File([new Uint8Array(size)], "photo.png", { type });
    expect(
      await products.CreateProduct(sessionId, { ...input, image })
    ).toEqual({ status: "invalid" });
    expect(await list()).toEqual(before);
    const [category] = await categories.ListCategories(sessionId);
    expect(category.productCount).toBe(1);
  }
);

test("reopening preserves image bytes, MIME type and trimmed SKU with leading zeros", async () => {
  const { products, db, input, list } = await fixture();
  const png = Uint8Array.from(
    atob(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
    ),
    (character) => character.charCodeAt(0)
  );
  const image = new File([png], "product.png", { type: "image/png" });
  expect(
    await products.CreateProduct(sessionId, {
      ...input,
      image,
      sku: "  001-LaT  ",
    })
  ).toEqual({ status: "success" });
  db.close();
  await db.open();
  const [saved] = await list();
  expect(saved.sku).toBe("001-LaT");
  expect(saved.name).toBe("Latte");
  expect(saved.image?.type).toBe("image/png");
  expect(await saved.image?.bytes()).toEqual(png);
});

test("blank SKU is treated as absent and image is optional", async () => {
  const { products, input, list } = await fixture();
  expect(
    await products.CreateProduct(sessionId, { ...input, sku: "  \t " })
  ).toEqual({ status: "success" });
  const [saved] = await list();
  expect(saved.sku).toBeUndefined();
  expect(saved.image).toBeUndefined();
});

async function editFixture() {
  const state = await fixture();
  const image = new File(["original"], "latte.png", { type: "image/png" });
  const result = await state.products.CreateProduct(sessionId, {
    ...state.input,
    image,
    sku: "001",
  });
  if (result.status !== "success") {
    throw new Error(result.status);
  }
  const [original] = await state.list();
  return {
    ...state,
    original,
    edit: { ...state.input, name: "  Mocha  ", price: "2,50" },
  };
}

async function addTeaCategory(categories: CategoriesClient) {
  await categories.CreateCategory(sessionId, "Tea");
  const tea = (await categories.ListActiveCategories(sessionId)).find(
    (category) => category.name === "Tea"
  );
  if (!tea) {
    throw new Error("Missing Tea category");
  }
  return tea;
}

test("editing persists new values and category counts while retaining identity, SKU and image", async () => {
  const { categories, db, products, original, edit } = await editFixture();
  const tea = await addTeaCategory(categories);
  const past = new Date(0).toISOString();
  await db.table("products").update(original.id, { updatedAt: past });
  expect(
    await products.UpdateProduct(sessionId, original.id, {
      ...edit,
      categoryId: tea.id,
    })
  ).toEqual({ status: "success" });
  db.close();
  await db.open();
  const result = await products.GetProductById(sessionId, original.id);
  if (result.status !== "success") {
    throw new Error(result.status);
  }
  expect(result.product).toEqual({
    ...original,
    categoryId: tea.id,
    name: "Mocha",
    price: 2.5,
    updatedAt: expect.any(String),
  });
  expect(result.product.updatedAt).not.toBe(past);
  expect(await result.product.image?.text()).toBe("original");
  const counts = await products.CountByCategory([original.categoryId, tea.id]);
  expect(counts.get(original.categoryId) ?? 0).toBe(0);
  expect(counts.get(tea.id)).toBe(1);
});

test("rapid edits clear only the explicitly cleared optional fields", async () => {
  const { products, original, edit, list } = await editFixture();
  const results = await Promise.all([
    products.UpdateProduct(sessionId, original.id, { ...edit, sku: "  " }),
    products.UpdateProduct(sessionId, original.id, {
      ...edit,
      image: undefined,
    }),
  ]);
  expect(results).toEqual([{ status: "success" }, { status: "success" }]);
  const saved = await list();
  expect(saved).toHaveLength(1);
  expect(saved[0].id).toBe(original.id);
  expect(saved[0].image).toBeUndefined();
  expect(saved[0].sku).toBeUndefined();
});

test("reading and editing a missing product leaves the catalog unchanged", async () => {
  const { products, original, edit, list } = await editFixture();
  expect(await products.GetProductById(sessionId, "missing")).toEqual({
    status: "notFound",
  });
  expect(await products.UpdateProduct(sessionId, "missing", edit)).toEqual({
    status: "notFound",
  });
  expect(await list()).toEqual([original]);
});

test("expired sessions cannot open or edit an existing product", async () => {
  const { products, original, edit, list } = await editFixture();
  expect(await products.GetProductById("expired", original.id)).toEqual({
    status: "signedOut",
  });
  expect(await products.UpdateProduct("expired", original.id, edit)).toEqual({
    status: "signedOut",
  });
  expect(await list()).toEqual([original]);
});

test("edits reject prices incompatible with the current currency without writing", async () => {
  const { products, db, original, edit, list } = await editFixture();
  await createSettingsClient(db).UpdateSettings({ currency: "JPY" });
  expect(await products.UpdateProduct(sessionId, original.id, edit)).toEqual({
    status: "invalid",
  });
  expect(await list()).toEqual([original]);
});

test("edits cannot save to a category disabled since opening the product", async () => {
  const { products, categories, original, edit, list } = await editFixture();
  const tea = await addTeaCategory(categories);
  expect(await categories.SetCategoryActive(sessionId, tea.id, false)).toEqual({
    status: "success",
  });
  expect(
    await products.UpdateProduct(sessionId, original.id, {
      ...edit,
      categoryId: tea.id,
    })
  ).toEqual({
    status: "categoryUnavailable",
  });
  expect(await list()).toEqual([original]);
});

test("a failed edit rolls back and retry updates the same product once", async () => {
  const { db, products, original, edit, list } = await editFixture();
  const table = db.table("products");
  const fail = () => {
    throw new Error("write failed");
  };
  table.hook("updating", fail);
  expect(await products.UpdateProduct(sessionId, original.id, edit)).toEqual({
    status: "storageError",
  });
  expect(await list()).toEqual([original]);
  table.hook("updating").unsubscribe(fail);
  expect(await products.UpdateProduct(sessionId, original.id, edit)).toEqual({
    status: "success",
  });
  expect(await list()).toEqual([
    { ...original, name: "Mocha", price: 2.5, updatedAt: expect.any(String) },
  ]);
});

test("storage errors while opening a product are recoverable and distinct from a missing product", async () => {
  const { db, products, original } = await editFixture();
  db.close();
  expect(await products.GetProductById(sessionId, original.id)).toEqual({
    status: "storageError",
  });
  await db.open();
  expect(await products.GetProductById(sessionId, original.id)).toEqual({
    status: "success",
    product: original,
  });
});
