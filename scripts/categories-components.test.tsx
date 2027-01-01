import { expect, mock, test } from "bun:test";
import { createInstance } from "i18next";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { CategoriesView } from "../src/components/categories/categories";
import { resources } from "../src/i18n/catalogs";
import type { Category } from "../src/modules/categories/categories.client";

const drinks: Category = {
  id: "drinks",
  name: "Drinks",
  position: 0,
  active: true,
  productCount: 0,
};
const snacks: Category = {
  id: "snacks",
  name: "Snacks",
  position: 1,
  active: false,
  productCount: 1,
};

const inputTag = /<input [^>]*>/u;
const buttonTags = /<button [^>]*aria-label="(?<label>[^"]+)"[^>]*>/gu;
const pressedAttribute = /aria-pressed="(?<pressed>true|false)"/u;
const elementTags = /<[^>]+>/gu;

async function render(
  categories: Category[] | undefined,
  failed = false,
  lng = "en"
) {
  const i18n = createInstance();
  await i18n.init({ resources, lng, interpolation: { escapeValue: false } });
  const html = renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>
      <CategoriesView
        categories={categories}
        failed={failed}
        retry={mock()}
        sessionId="session"
      />
    </I18nextProvider>
  );
  const inputDisabled = html.match(inputTag)?.[0].includes(' disabled=""');
  const buttons = new Map<string, { disabled: boolean; pressed?: string }>();
  for (const [tag, label] of html.matchAll(buttonTags)) {
    buttons.set(label, {
      disabled: tag.includes(' disabled=""'),
      pressed: tag.match(pressedAttribute)?.groups?.pressed,
    });
  }
  return { buttons, html, inputDisabled };
}

test("loading keeps the total label and form visible without showing an empty state", async () => {
  const { html, inputDisabled } = await render(undefined);
  expect(html).toContain("Total");
  expect(html).toContain('aria-label="Category name"');
  expect(inputDisabled).toBe(true);
  expect(html).toContain("Add category");
  expect(html).toContain('data-slot="skeleton"');
  expect(html).not.toContain("No categories yet");
  expect(html).not.toContain("Try again");
});

test("an empty list offers creation and no row actions", async () => {
  const { buttons, html, inputDisabled } = await render([]);
  expect(inputDisabled).toBe(false);
  expect(html).toContain("No categories yet");
  expect(html).toContain("Add category");
  expect(html).not.toContain('data-slot="skeleton"');
  expect(buttons.size).toBe(0);
});

test("a failed read offers recovery instead of suggesting the list is empty", async () => {
  const { html, inputDisabled } = await render(undefined, true);
  expect(inputDisabled).toBe(true);
  expect(html).toContain('role="alert"');
  expect(html).toContain("Try again");
  expect(html).not.toContain("No categories yet");
  expect(html).not.toContain('data-slot="skeleton"');
});

test("the only category can be hidden or deleted but cannot move", async () => {
  const { buttons, html } = await render([drinks]);
  expect(html).toContain("0 products");
  expect(html).not.toContain("Categories with products");
  expect(buttons.get("Move Drinks up")?.disabled).toBe(true);
  expect(buttons.get("Move Drinks down")?.disabled).toBe(true);
  expect(buttons.get("Active — Hide Drinks")).toEqual({
    disabled: false,
    pressed: undefined,
  });
  expect(buttons.get("Delete Drinks")?.disabled).toBe(false);
});

test("hidden rows count toward the total and move within the same ordering", async () => {
  const { buttons, html } = await render([drinks, snacks]);
  expect(html.replace(elementTags, "")).toContain("Total (2)");
  expect(html.indexOf("Drinks")).toBeLessThan(html.indexOf("Snacks"));
  expect(buttons.get("Move Drinks up")?.disabled).toBe(true);
  expect(buttons.get("Move Drinks down")?.disabled).toBe(false);
  expect(buttons.get("Move Snacks up")?.disabled).toBe(false);
  expect(buttons.get("Move Snacks down")?.disabled).toBe(true);
  expect(buttons.get("Hidden — Show Snacks")).toEqual({
    disabled: false,
    pressed: undefined,
  });
});

test("a category with a product cannot be hidden or deleted", async () => {
  const { buttons, html } = await render([{ ...drinks, productCount: 1 }]);
  expect(buttons.get("Active — Hide Drinks")?.disabled).toBe(true);
  expect(buttons.get("Delete Drinks")?.disabled).toBe(true);
  expect(html).toContain(
    "Categories with products can’t be hidden or deleted."
  );
});

test("one product prevents deletion and explains why, even on hidden rows", async () => {
  const { buttons, html } = await render([drinks, snacks]);
  expect(html).toContain("1 product");
  expect(html).not.toContain("1 products");
  expect(html).toContain(
    "Categories with products can’t be hidden or deleted."
  );
  expect(buttons.get("Delete Snacks")?.disabled).toBe(true);
  expect(buttons.get("Delete Drinks")?.disabled).toBe(false);
});

test("Indonesian controls preserve user-entered names and safely render markup as text", async () => {
  const { html } = await render(
    [{ ...drinks, name: "<Tea> & Coffee", productCount: 2 }],
    false,
    "id"
  );
  expect(html).toContain("Nama kategori");
  expect(html).toContain("Tambah kategori");
  expect(html).toContain("2 produk");
  expect(html).toContain(
    'aria-label="Aktif — Sembunyikan &lt;Tea&gt; &amp; Coffee"'
  );
  expect(html).not.toContain("<Tea>");
  expect(html).toContain(
    "Kategori yang berisi produk tidak dapat disembunyikan atau dihapus."
  );
});
