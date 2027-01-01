import { expect, mock, test } from "bun:test";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import { createInstance } from "i18next";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { ModifierGroupForm } from "../src/components/modifiers/modifier-group-form";
import { ModifiersView } from "../src/components/modifiers/modifiers";
import { resources } from "../src/i18n/catalogs";
import type { ModifierGroup } from "../src/modules/modifiers/modifiers.client";

const listRows = /<li(?: [^>]*)?>.*?<\/li>/gu;
const groups: ModifierGroup[] = [
  {
    id: "1",
    name: "Size",
    selection: "single",
    required: true,
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
  },
  {
    id: "2",
    name: "Extras",
    selection: "multiple",
    required: false,
    createdAt: "2026-01-02",
    updatedAt: "2026-01-02",
  },
];

async function render(view: ReactElement, lng = "en") {
  const i18n = createInstance();
  await i18n.init({ resources, lng });
  const router = createRouter({
    routeTree: createRootRoute(),
    history: createMemoryHistory({ initialEntries: ["/app/modifiers"] }),
  });
  return renderToStaticMarkup(
    <RouterContextProvider router={router}>
      <I18nextProvider i18n={i18n}>{view}</I18nextProvider>
    </RouterContextProvider>
  );
}

function library(
  data: ModifierGroup[] | undefined,
  initialSearch?: string,
  failed = false
) {
  const retry = mock();
  return render(
    <ModifiersView
      failed={failed}
      groups={data}
      initialSearch={initialSearch}
      onOpen={mock()}
      retry={retry}
    />
  );
}

test("loading leaves named search and group creation available", async () => {
  const html = await library(undefined);
  expect(html).toContain('type="search"');
  expect(html).toContain('aria-label="Search modifier groups"');
  expect(html).toContain('aria-label="New group"');
  expect(html).toContain('href="/app/modifiers/new"');
  expect(html).toContain('data-slot="skeleton"');
  expect(html).not.toContain("No modifier groups yet");
  expect(html).not.toContain("<form");
});

test("failed load exposes retry without an empty or loading state", async () => {
  const html = await library(undefined, undefined, true);
  expect(html).toContain('role="alert"');
  expect(html).toContain("Couldn’t load modifier groups.");
  expect(html).toContain("Retry");
  expect(html).not.toContain('data-slot="skeleton"');
  expect(html).not.toContain("No modifier groups yet");
});

test("empty library is distinct from a search with no matches", async () => {
  const empty = await library([]);
  expect(empty).toContain("No modifier groups yet");
  expect(empty).not.toContain("No matching groups");
  const filtered = await library(groups, "fruit");
  expect(filtered).toContain("No matching groups");
  expect(filtered).not.toContain("No modifier groups yet");
  expect(filtered.match(listRows)).toBeNull();
});

test("blank search preserves creation order and read-only selection details", async () => {
  const html = await library(groups, "  ");
  const rows = html.match(listRows) ?? [];
  expect(rows).toHaveLength(2);
  expect(rows[0]).toContain("Size");
  expect(rows[0]).toContain("Single · Required");
  expect(rows[1]).toContain("Extras");
  expect(rows[1]).toContain("Multiple · Optional");
  expect(rows.join("")).not.toContain("<button");
  expect(rows.join("")).not.toContain("<a ");
});

test("restored search preserves typed text and ignores case and surrounding spaces", async () => {
  const html = await library(groups, "  Xtr  ");
  expect(html).toContain('value="  Xtr  "');
  expect(html).toContain("Extras");
  expect(html).not.toContain(">Size<");
});

test.each(["en", "id"] as const)(
  "creation starts blank with multiple optional choices in %s",
  async (lng) => {
    const onCreated = mock(() => Promise.resolve());
    const onClose = mock();
    const html = await render(
      <ModifierGroupForm
        onClose={onClose}
        onCreated={onCreated}
        sessionId="session"
      />,
      lng
    );
    const {
      common,
      pages: { modifiers },
    } = resources[lng].translation;
    expect(html).toContain('name="name"');
    expect(html).toContain('value=""');
    expect(html).toContain(modifiers.form.name);
    expect(html).toContain(modifiers.form.selection);
    expect(html).toContain(modifiers.form.requirement);
    expect(html).toContain(modifiers.multiple);
    expect(html).toContain(modifiers.optional);
    expect(html).toContain(common.cancel);
    expect(html).toContain(modifiers.form.submit);
    expect(html).not.toContain(modifiers.form.invalid);
  }
);
