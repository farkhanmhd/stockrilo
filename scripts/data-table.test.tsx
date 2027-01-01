import { expect, test } from "bun:test";
import { createInstance } from "i18next";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { DataTable } from "../src/components/table/data-table";
import { resources } from "../src/i18n/catalogs";

const i18n = createInstance();
await i18n.init({ resources, lng: "en" });
function markup(element: React.ReactElement) {
  return renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>{element}</I18nextProvider>
  );
}
const columns = [
  { accessorKey: "name", header: "Name", meta: { width: "12rem" } },
];
const data = [{ name: "Cream" }, { name: "Milk" }];

function renderGrid(items: typeof data, loading = false) {
  return markup(
    <DataTable
      columns={columns}
      data={items}
      isLoading={loading}
      rowSelection={{ "1": true }}
    >
      <DataTable.Grid emptyMessage="Empty" />
    </DataTable>
  );
}

test("selected state belongs only to the selected row", () => {
  const html = renderGrid(data);
  expect(html).toContain("grid-template-columns:12rem");
  expect(html).toContain("Cream");
  expect(html).toContain("Milk");
  expect(html.match(/data-state="selected"/gu)).toHaveLength(1);
  expect(html).not.toContain("Empty");
});
test("loading hides stale rows but keeps column labels", () => {
  const html = renderGrid(data, true);
  expect(html).toContain("Name");
  expect(html).toContain("data-table-skeleton-cell");
  expect(html).not.toContain("Milk");
  expect(html).not.toContain("Empty");
});
test("empty results replace loading cells", () => {
  const html = renderGrid([]);
  expect(html).toContain("Empty");
  expect(html).not.toContain("data-table-skeleton-cell");
});
test("manual pagination renders the supplied page without filtering or slicing it again", () => {
  const html = markup(
    <DataTable
      columns={columns}
      data={data}
      isLoading={false}
      manualPagination
      searchQuery={{ page: 3, limit: 2, query: "dairy" }}
      total={6}
    >
      <DataTable.Grid />
      <DataTable.Pagination />
    </DataTable>
  );
  expect(html).toContain("Cream");
  expect(html).toContain("Milk");
  expect(html).toContain("Page 3 of 3");
});

function manualControls(onSearchQueryChange?: () => void) {
  return markup(
    <DataTable
      columns={columns}
      data={data}
      isLoading={false}
      manualPagination
      onSearchQueryChange={onSearchQueryChange}
      searchQuery={{ page: 2, limit: 10 }}
      total={30}
    >
      <DataTable.Search />
      <DataTable.RowLimit />
      <DataTable.Pagination />
    </DataTable>
  );
}

test("manual controls are disabled without a query handler", () => {
  const controls =
    manualControls().match(
      /<(?:input|button)\b[^>]*aria-label="[^"]+"[^>]*>/gu
    ) ?? [];
  expect(controls).toHaveLength(6);
  for (const control of controls) {
    expect(control).toContain("disabled=");
  }
});
test("manual controls can be used on an intermediate page with a query handler", () => {
  const html = manualControls(() => undefined);
  expect(html).not.toContain("disabled=");
  expect(html).toContain("Page 2 of 3");
});
