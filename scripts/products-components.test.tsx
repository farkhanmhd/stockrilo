import { expect, mock, test } from "bun:test";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import { createInstance } from "i18next";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { ProductForm } from "../src/components/products/product-form";
import { ProductsView } from "../src/components/products/products";
import { resources } from "../src/i18n/catalogs";
import type { ProductsState } from "../src/modules/products/hooks/use-products";

const searchInput = /<input [^>]*type="search"[^>]*>/u;
const disabledSave = /<button[^>]* disabled=""[^>]*>Save/u;
const disabledAdd = /<button[^>]* disabled=""[^>]*>Add Product/u;
const category = {
  id: "a",
  name: "Tea",
  position: 0,
  active: true,
  productCount: 0,
};
const empty = {
  categories: [category],
  active: [category],
  currency: "USD",
  products: [],
};
async function render(data: ProductsState["data"], failed = false) {
  const i18n = createInstance();
  await i18n.init({ resources, lng: "en" });
  const router = createRouter({
    routeTree: createRootRoute(),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  const props = { data, failed, retry: mock() };
  return renderToStaticMarkup(
    <RouterContextProvider router={router}>
      <I18nextProvider i18n={i18n}>
        <ProductsView {...props} />
        <ProductForm {...props} sessionId="session" />
      </I18nextProvider>
    </RouterContextProvider>
  );
}

test.each([
  ["loading", undefined, false],
  ["failed", undefined, true],
  ["empty", empty, false],
] as const)(
  "%s catalog shows a named search field in place of the total",
  async (_, data, failed) => {
    const html = await render(data, failed);
    const input = html.match(searchInput)?.[0];
    expect(input).toContain('aria-label="Search by name or SKU"');
    expect(input).toContain('placeholder="Search by name or SKU"');
    expect(html).not.toContain("Total");
  }
);

test("loading keeps product labels and disabled actions visible", async () => {
  const html = await render(undefined);
  expect(html).toMatch(disabledAdd);
  for (const label of [
    "Add Product",
    "Product name",
    "Selling price",
    "Category",
    "Save",
  ]) {
    expect(html).toContain(label);
  }
  expect(html).not.toContain("<h1");
  expect(html).toContain('data-slot="skeleton"');
  expect(html).toMatch(disabledSave);
  expect(html).not.toContain("No products yet");
});

test("failed loads expose retry without reporting an empty catalog", async () => {
  const html = await render(undefined, true);
  expect(html).toContain('role="alert"');
  expect(html).toContain("Retry");
  expect(html).not.toContain("No products yet");
  expect(html).not.toContain('data-slot="skeleton"');
});

test("empty catalog links to creation with an active category", async () => {
  const html = await render(empty);
  expect(html).toContain("No products yet");
  expect(html).not.toContain("No products match your search.");
  expect(html).toContain('href="/app/products/new"');
});

test("inactive categories retain catalog labels and block new products", async () => {
  const html = await render({
    ...empty,
    active: [],
    categories: [{ ...category, active: false, productCount: 1 }],
    products: [
      {
        id: "1",
        name: "Chai",
        categoryId: "a",
        price: 2.5,
        createdAt: "2026",
        updatedAt: "2026",
      },
    ],
  });
  expect(html).toContain("Chai");
  expect(html).toContain("Tea");
  expect(html).toContain("$2.50");
  expect(html).toContain('href="/app/categories"');
  expect(html).not.toContain('href="/app/products/new"');
  expect(html).toMatch(disabledAdd);
});
