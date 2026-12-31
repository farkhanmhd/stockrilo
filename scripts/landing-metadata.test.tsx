import { expect, test } from "bun:test";
import { createInstance } from "i18next";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { LandingMetadata } from "../src/components/landing/metadata";
import { resources } from "../src/i18n/catalogs";
import { landingLanguage } from "../src/i18n/landing-language";

const origin = "https://stockrilo.invalid";
const headTags = /<(?:title|link|meta|script)\b[^>]*>/gu;

async function renderMetadata(lng: keyof typeof resources, site?: string) {
  const i18n = createInstance();
  await i18n.init({ resources, lng, fallbackLng: false });
  return renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>
      <LandingMetadata origin={site} />
    </I18nextProvider>
  );
}

for (const [path, locale] of [
  ["/", "en"],
  ["/id/", "id"],
] as const) {
  test(`landing metadata belongs to the public ${locale} URL`, async () => {
    expect(landingLanguage(path)).toBe(locale);
    const html = await renderMetadata(locale, origin);
    const tags = html.match(headTags) ?? [];
    expect(html).toContain(resources[locale].translation.metadata.app.title);
    expect(tags.filter((tag) => tag.includes('rel="canonical"'))).toEqual([
      expect.stringContaining(`href="${origin}${path}"`),
    ]);
    expect(html).toContain(`"inLanguage":"${locale}"`);
    for (const tag of tags) {
      expect(tag).toContain("data-stockrilo-landing");
    }
  });
}

test("missing site origin keeps localized metadata without publishing guessed URLs", async () => {
  const html = await renderMetadata("id");
  expect(html).toContain(resources.id.translation.metadata.app.title);
  expect(html).not.toContain('rel="canonical"');
  expect(html).not.toContain('rel="alternate"');
  expect(html).not.toContain('property="og:url"');
  expect(html).not.toContain('property="og:image"');
});

test("private routes and unrecognized locale paths cannot select landing metadata", () => {
  for (const path of [
    "/setup",
    "/login",
    "/forgot-password",
    "/app",
    "/app/users/42",
    "/settings/language",
    "/id/app",
    "/idaho",
    "/fr/",
  ]) {
    expect(landingLanguage(path), path).toBeNull();
  }
});
