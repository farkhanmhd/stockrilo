import * as Bun from "bun";
import { createInstance } from "i18next";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { loadEnv } from "vite";
import { LandingEntry } from "../src/components/landing/landing-entry";
import { LandingMetadata } from "../src/components/landing/metadata";
import { resources } from "../src/i18n/catalogs";
import { landingPath } from "../src/i18n/landing-language";

const site = loadEnv("production", process.cwd()).VITE_SITE_URL;
const origin = site ? new URL(site).origin : undefined;
if (!origin) {
  process.stderr.write(
    "Warning: VITE_SITE_URL is unset. The static landing pages will omit canonical, hreflang and social URLs, and no sitemap will be generated.\n"
  );
}
if (
  site &&
  (!(site.startsWith("https://") || site.startsWith("http://")) ||
    new URL(site).href !== `${origin}/`)
) {
  throw new Error("VITE_SITE_URL must be an HTTP(S) origin without a path");
}
const template = await Bun.file("dist/index.html").text();
const buildYear = new Date().getFullYear();
const locales = ["en", "id"] as const;
await Bun.write(
  "dist/app.html",
  template.replace("</head>", '<meta name="robots" content="noindex"></head>')
);
await Promise.all(
  locales.map(async (lng) => {
    const i18n = createInstance();
    await i18n.init({ resources, lng, interpolation: { escapeValue: false } });
    const head = renderToStaticMarkup(
      <I18nextProvider i18n={i18n}>
        <LandingMetadata origin={origin} />
      </I18nextProvider>
    );
    const page = renderToString(
      <I18nextProvider i18n={i18n}>
        <LandingEntry initialYear={buildYear} />
      </I18nextProvider>
    );
    const html = template
      .replace('lang="en"', `lang="${lng}"`)
      .replace("</head>", () => `${head}</head>`)
      .replace(
        '<div id="root"></div>',
        () =>
          `<div id="root" data-build-year="${buildYear}" data-prerendered="${lng}">${page}</div>`
      );
    await Bun.write(`dist${landingPath(lng)}index.html`, html);
  })
);
let robots = "User-agent: *\nAllow: /\n";
if (origin) {
  const urls = locales
    .map((lng) => `<url><loc>${origin}${landingPath(lng)}</loc></url>`)
    .join("\n");
  await Bun.write(
    "dist/sitemap.xml",
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
  );
  robots += `Sitemap: ${origin}/sitemap.xml\n`;
}
await Bun.write("dist/robots.txt", robots);
