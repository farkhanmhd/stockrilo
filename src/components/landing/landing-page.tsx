import { domAnimation, LazyMotion } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { FeatureShowcase } from "@/components/landing/feature-showcase";
import { LandingHero, RegisterShowcase } from "@/components/landing/hero";
import { HighlightsGallery } from "@/components/landing/highlights-gallery";
import {
  LandingFooter,
  LandingHeader,
  StorageContext,
} from "@/components/landing/navigation";
import { HowItWorks, LandingCTA, LandingFAQ } from "@/components/landing/setup";
import { Button } from "@/components/ui/button";
import { isStorageAvailable } from "@/lib/storage-available";
import { LandingMetadata } from "./metadata";

function ReloadButton({ children }: { children?: React.ReactNode }) {
  const reload = useCallback(() => window.location.reload(), []);
  return (
    <Button
      className="min-h-11 px-0 font-semibold text-inherit underline"
      onClick={reload}
      type="button"
      variant="link"
    >
      {children}
    </Button>
  );
}

export function LandingPage({ initialYear }: { initialYear?: number }) {
  const { t } = useTranslation();
  const [client, setClient] = useState<{
    storageAvailable: boolean;
    year: number;
  } | null>(null);
  useEffect(() => {
    for (const tag of document.head.querySelectorAll(
      "[data-stockrilo-landing]"
    )) {
      tag.remove();
    }
    setClient({
      storageAvailable: isStorageAvailable(),
      year: new Date().getFullYear(),
    });
  }, []);
  const storageAvailable = client?.storageAvailable ?? null;
  return (
    <LazyMotion features={domAnimation}>
      {client === null ? null : (
        <LandingMetadata
          origin={import.meta.env.VITE_SITE_URL || window.location.origin}
        />
      )}
      <div className="landing bg-background text-foreground" id="top">
        <a
          className="focus:bg-background sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:p-3"
          href="#main"
        >
          {t("pages.landing.skip")}
        </a>
        <StorageContext value={storageAvailable}>
          <LandingHeader />
          <main id="main">
            {storageAvailable === false ? (
              <p
                className="landing-container bg-accent text-accent-foreground rounded-xl p-4"
                id="storage"
              >
                <Trans
                  components={{ reload: <ReloadButton /> }}
                  i18nKey="pages.landing.storage"
                  t={t}
                />
              </p>
            ) : null}
            <LandingHero />
            <RegisterShowcase />
            <HighlightsGallery />
            <FeatureShowcase />
            <HowItWorks />
            <LandingFAQ />
            <LandingCTA />
          </main>
        </StorageContext>
        <LandingFooter year={client?.year ?? initialYear} />
      </div>
    </LazyMotion>
  );
}
