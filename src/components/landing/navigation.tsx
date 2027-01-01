import { GithubIcon, Menu01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useInView } from "framer-motion";
import { createContext, use, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Copyright } from "@/components/commons/copyright";
import { ThemeToggle } from "@/components/commons/themes/theme-provider";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const links = [
  { href: "#demo", label: "pages.landing.header.links.demo" },
  { href: "#features", label: "pages.landing.header.links.features" },
  { href: "#faq", label: "pages.landing.header.links.faq" },
] as const;

export const StorageContext = createContext<boolean | null>(null);
export function SetupLink({
  placement,
}: {
  placement: "header" | "hero" | "closing";
}) {
  const storageAvailable = use(StorageContext);
  const { t, i18n } = useTranslation();
  const label =
    placement === "closing"
      ? t("pages.landing.setup")
      : t("pages.landing.header.getStarted");
  const dimensions =
    placement === "header" ? "h-9 px-4" : "h-12 px-6 text-base md:h-13 md:px-7";
  if (storageAvailable === null) {
    return (
      <Button
        className={dimensions}
        disabled
        size="lg"
        type="button"
        variant="default"
      >
        {label}
      </Button>
    );
  }
  const className = cn(
    buttonVariants({ variant: "default", size: "lg" }),
    dimensions
  );
  return (
    <a
      className={className}
      href={storageAvailable ? `/setup?lang=${i18n.language}` : "#storage"}
    >
      {label}
    </a>
  );
}

function PageLinks() {
  const { t } = useTranslation();
  const closeMenu = useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>) => {
      event.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
    },
    []
  );
  return links.map(({ href, label }) => (
    <a
      className="hover:text-primary active:text-primary inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline active:underline"
      href={href}
      key={href}
      onClick={closeMenu}
    >
      {t(label)}
    </a>
  ));
}

export function LandingHeader() {
  const storageAvailable = use(StorageContext);
  const { t } = useTranslation();
  const top = useRef<HTMLSpanElement>(null);
  const atTop = useInView(top);
  return (
    <>
      <span aria-hidden="true" className="absolute top-0 size-px" ref={top} />
      <header
        className={cn(
          "sticky top-0 z-40 border-b text-sm",
          atTop
            ? "border-transparent"
            : "border-border bg-background/85 backdrop-blur-xl"
        )}
      >
        <div className="landing-container flex h-[calc(var(--header-height)-1px)] items-center justify-between gap-1 lg:grid lg:grid-cols-[1fr_auto_1fr]">
          <a
            className="inline-flex min-h-11 items-center gap-2 justify-self-start text-lg font-bold tracking-tight sm:text-xl"
            href="#top"
          >
            <span
              aria-hidden="true"
              className="bg-primary text-primary-foreground grid size-8 place-items-center rounded-xl font-extrabold max-[22rem]:hidden"
            >
              {t("common.brand").charAt(0)}
            </span>
            {t("common.brand")}
          </a>
          <nav
            aria-label={t("pages.landing.header.main")}
            className="hidden gap-5 md:flex lg:gap-9"
          >
            <PageLinks />
          </nav>
          <div className="flex items-center gap-1 justify-self-end lg:gap-3">
            <div className="hidden items-center sm:flex">
              <LanguageSwitcher />
              {storageAvailable ? <ThemeToggle /> : null}
            </div>
            <SetupLink placement="header" />
            <Button
              aria-label={t("pages.landing.header.openNavigation")}
              className="size-11 md:hidden"
              popoverTarget="mobile-menu"
              size="icon-lg"
              type="button"
              variant="ghost"
            >
              <HugeiconsIcon aria-hidden="true" icon={Menu01Icon} />
            </Button>
          </div>
          <nav
            aria-label={t("pages.landing.header.mobile")}
            className="bg-popover text-popover-foreground rounded-2xl border px-6 py-3 shadow-lg open:ms-auto open:me-4 open:mt-15 open:mb-auto open:grid open:min-w-48 md:open:hidden"
            id="mobile-menu"
            popover="auto"
          >
            <PageLinks />
            <div className="flex items-center gap-1 sm:hidden">
              <LanguageSwitcher />
              {storageAvailable ? <ThemeToggle /> : null}
            </div>
          </nav>
        </div>
      </header>
    </>
  );
}

export function LandingFooter({ year }: { year?: number }) {
  const { t } = useTranslation();
  return (
    <footer className="landing-container text-center">
      <div className="mx-auto max-w-[54ch] py-12 md:py-16">
        <h2 className="text-lg font-semibold tracking-tight md:text-xl">
          {t("pages.landing.footer.author")}
        </h2>
        <p className="text-muted-foreground mt-3 leading-relaxed text-balance">
          {t("pages.landing.footer.story")}
        </p>
        <a
          className="hover:text-primary mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-medium underline-offset-4 hover:underline"
          href="https://github.com/farkhanmhd"
        >
          <HugeiconsIcon aria-hidden="true" icon={GithubIcon} size={18} />
          {t("pages.landing.footer.github")}
        </a>
      </div>
      <div className="border-t py-6 [&>p]:text-xs">
        <Copyright year={year} />
      </div>
    </footer>
  );
}
