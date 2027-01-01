import { expect, mock, test } from "bun:test";
import { createInstance } from "i18next";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { AddInventory } from "../src/components/inventory/add-inventory";
import { Inventory } from "../src/components/inventory/inventory";
import { resources } from "../src/i18n/catalogs";
import type { InventoryItem } from "../src/modules/inventory/inventory.client";

const milk: InventoryItem = {
  id: "milk",
  name: "Milk",
  kind: "ingredient",
  category: "Dairy",
  baseUnit: "ml",
  displayUnit: "L",
  quantityOnHand: 1250,
  minimumStock: 1500,
  defaultSlotId: null,
  createdAt: "",
  updatedAt: "",
  deletedAt: null,
};
async function render(
  items: InventoryItem[],
  state: "loading" | "error" | "ready" = "ready",
  lng = "en"
) {
  const i18n = createInstance();
  await i18n.init({ resources, lng });
  const data = {
    items,
    slots: [],
    movements: [],
    isLoading: state === "loading",
    isError: state === "error",
    retry: mock(),
    createItem: mock(),
    updateItem: mock(),
    deleteItem: mock(),
  };
  return renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>
      <Inventory.Root data={data}>
        <Inventory.ReadError />
        <Inventory.Filters>
          <AddInventory.Root>
            <AddInventory.Trigger />
          </AddInventory.Root>
        </Inventory.Filters>
        <Inventory.StockList />
      </Inventory.Root>
    </I18nextProvider>
  );
}
test("stock list shows only the display balance and status for a low item", async () => {
  const html = await render([milk]);
  expect(html).toContain("Milk");
  expect(html).toContain("1.25 L");
  expect(html).toContain("Low stock");
  for (const hidden of ["<table", "Dairy", "1.5 L", " ml", "Minimum"]) {
    expect(html).not.toContain(hidden);
  }
});
test("Indonesian balances use a decimal comma", async () => {
  expect(await render([milk], "ready", "id")).toContain("1,25 L");
});
test("loading keeps creation available without an empty result", async () => {
  const html = await render([], "loading");
  expect(html).toContain("Add inventory");
  expect(html).toContain('aria-busy="true"');
  expect(html).not.toContain("No ingredients");
});
test("a failed read offers retry instead of an empty result", async () => {
  const html = await render([], "error");
  expect(html).toContain("Try again");
  expect(html).not.toContain("No ingredients");
});
test("an empty inventory still offers creation", async () => {
  const html = await render([]);
  expect(html).toContain("No ingredients or materials yet.");
  expect(html).toContain("Add inventory");
});

test("row actions identify the item in both languages", async () => {
  const english = await render([milk]);
  const indonesian = await render([milk], "ready", "id");
  expect(english).toContain('aria-label="Adjust stock for Milk"');
  expect(indonesian).toContain('aria-label="Sesuaikan stok Milk"');
  expect(english).toContain('aria-label="Edit Milk"');
  expect(english).toContain('aria-label="Delete Milk"');
  expect(indonesian).toContain('aria-label="Ubah Milk"');
  expect(indonesian).toContain('aria-label="Hapus Milk"');
});
