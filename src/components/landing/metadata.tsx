import { useTranslation } from "react-i18next";

import { landingPath } from "@/i18n/landing-language";

export function LandingMetadata({ origin }: { origin?: string }) {
  const { t, i18n } = useTranslation();
  const { language } = i18n;
  const title = t("metadata.app.title");
  const description = t("metadata.app.description");
  const url = origin && new URL(landingPath(language), origin).href;
  const image = origin && new URL("/coffee-kiosk.webp", origin).href;
  const schema = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: t("common.brand"),
    description,
    url,
    image,
    inLanguage: language,
    applicationCategory: "BusinessApplication",
    offers: { "@type": "Offer", price: 0, priceCurrency: "IDR" },
  };
  return (
    <>
      <title data-stockrilo-landing="">{title}</title>
      <meta
        content={description}
        data-stockrilo-landing=""
        name="description"
      />
      <meta content="website" data-stockrilo-landing="" property="og:type" />
      <meta
        content={t("common.brand")}
        data-stockrilo-landing=""
        property="og:site_name"
      />
      <meta content={title} data-stockrilo-landing="" property="og:title" />
      <meta
        content={description}
        data-stockrilo-landing=""
        property="og:description"
      />
      <meta
        content={language === "id" ? "id_ID" : "en_US"}
        data-stockrilo-landing=""
        property="og:locale"
      />
      <meta
        content="summary_large_image"
        data-stockrilo-landing=""
        name="twitter:card"
      />
      <meta content={title} data-stockrilo-landing="" name="twitter:title" />
      <meta
        content={description}
        data-stockrilo-landing=""
        name="twitter:description"
      />
      {url && image ? (
        <>
          <link data-stockrilo-landing="" href={url} rel="canonical" />
          <link
            data-stockrilo-landing=""
            href={new URL("/", origin).href}
            hrefLang="en"
            rel="alternate"
          />
          <link
            data-stockrilo-landing=""
            href={new URL("/id/", origin).href}
            hrefLang="id"
            rel="alternate"
          />
          <meta content={url} data-stockrilo-landing="" property="og:url" />
          <meta content={image} data-stockrilo-landing="" property="og:image" />
          <meta
            content={t("pages.landing.hero.image")}
            data-stockrilo-landing=""
            property="og:image:alt"
          />
          <meta
            content={image}
            data-stockrilo-landing=""
            name="twitter:image"
          />
          <meta
            content={t("pages.landing.hero.image")}
            data-stockrilo-landing=""
            name="twitter:image:alt"
          />
        </>
      ) : null}
      <script data-stockrilo-landing="" type="application/ld+json">
        {JSON.stringify(schema).replaceAll("<", "\\u003c")}
      </script>
    </>
  );
}
