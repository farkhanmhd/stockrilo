import { expect, test } from "bun:test";
import { resolve } from "node:path";
import { createInstance } from "i18next";
import ts from "typescript";
import { resources as catalogs } from "../src/i18n/catalogs.ts";
import { checkTranslations } from "./check-i18n.ts";
import { collectTranslationUsage } from "./translation-usage.ts";

test("allows reordered placeholders and flags shared terms for review", () => {
  expect(
    checkTranslations(
      { cart: { label: "{{name}} costs {{price}}", total: "Total" } },
      { cart: { label: "{{price}} untuk {{name}}", total: "Total" } }
    )
  ).toEqual({ errors: [], identical: ["cart.total"] });
});

test("rejects missing, extra, blank, invalid and inconsistent messages", () => {
  const result = checkTranslations(
    {
      missing: "Save",
      blank: "Add",
      wrong: "More",
      invalid: [],
      name: "Hello {{name}}",
      link: "<link>Open</link>",
    },
    {
      extra: "Ya",
      blank: " ",
      wrong: { label: "Lainnya" },
      invalid: [],
      name: "Halo {{user}}",
      link: "Buka",
    }
  );
  expect(result.errors).toHaveLength(7);
});

test("React resolves grouped messages in each language without fallback", async () => {
  const i18n = createInstance();
  await i18n.init({ resources: catalogs, fallbackLng: false });
  for (const locale of Object.keys(catalogs)) {
    for (const key of [
      "pages.landing.hero.heading",
      "layouts.sidebar.dashboard",
      "layouts.siteHeader.lock",
      "components.registerDemo.checkout",
      "components.registerDemo.menu.lycheeTea",
      "common.total",
      "metadata.app.title",
    ] as const) {
      expect(i18n.exists(key, { lng: locale }), key).toBe(true);
    }
  }
});

test("tracks React lookups and narrows dynamic keys without keeping unused siblings", () => {
  const files = new Map([
    [
      resolve("src/menu.tsx"),
      `
        declare function t(key: string): string;
        declare const i18n: { t: typeof t };
        const links = ["nav.home", "nav.sales"] as const;
        declare const link: (typeof links)[number];
        declare const id: "tea" | "coffee";
        t(link);
        t(\`menu.\${id}\`);
        t("common.save");
        i18n.t("meta.title");
        <Trans i18nKey="home.heading" />;
        // t("common.comment")
        const unrelated = "common.unrelated";
      `,
    ],
    [resolve("src/menu.test.tsx"), 't("common.testOnly");'],
  ]);
  const options = { noLib: true, types: [], jsx: ts.JsxEmit.Preserve };
  const host = ts.createCompilerHost(options);
  host.getSourceFile = (name, target) => {
    const source = files.get(name);
    return source && ts.createSourceFile(name, source, target, true);
  };
  const used = collectTranslationUsage(
    ts.createProgram([...files.keys()], options, host)
  );
  for (const key of [
    "common.save",
    "meta.title",
    "home.heading",
    "nav.home",
    "nav.sales",
    "menu.tea",
    "menu.coffee",
  ]) {
    expect(used(key), key).toBe(true);
  }
  for (const key of [
    "menu.soda",
    "nav.settings",
    "common.comment",
    "common.unrelated",
    "common.testOnly",
  ]) {
    expect(used(key), key).toBe(false);
  }
});

test("reports unused translation keys when usage predicate is provided", () => {
  const result = checkTranslations(
    { common: { save: "Save", unused: "Unused" } },
    { common: { save: "Simpan", unused: "Tidak dipakai" } },
    (key) => key === "common.save"
  );
  expect(result.errors).toEqual(["Unused translation key: common.unused"]);
});
