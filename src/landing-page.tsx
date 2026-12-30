import {
  Add01Icon,
  ArrowRight02Icon,
  CashierIcon,
  ChartUpIcon,
  Menu01Icon,
  PackageIcon,
  PlayCircleIcon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { domAnimation, LazyMotion, m, useReducedMotion } from "framer-motion";
import { useCallback } from "react";
import { Trans, useTranslation } from "react-i18next";
import {
  ThemeProvider,
  ThemeToggle,
} from "@/components/commons/themes/theme-provider";
import { LanguageSwitcher } from "@/components/language-switcher";
import { RegisterDemo } from "@/components/register-demo";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const prepareRegister = () => {
  try {
    // The prototype clears existing registers on its first demo launch.
    localStorage.setItem("stockrilo-demo-reset-1", "1");

    return true;
  } catch {
    return false;
  }
};

const storageAvailable = prepareRegister();
const registerUrl = storageAvailable ? "/app" : "#storage";

const links = [
  { href: "#features", label: "pages.landing.header.links.features" },
  { href: "#demo", label: "pages.landing.header.links.demo" },
  { href: "#faq", label: "pages.landing.header.links.faq" },
] as const;

const features = [
  {
    icon: CashierIcon,
    title: "pages.landing.features.sale.title",
    copy: "pages.landing.features.sale.summary",
  },
  {
    icon: PackageIcon,
    title: "pages.landing.features.stock.title",
    copy: "pages.landing.features.stock.summary",
  },
  {
    icon: UserGroupIcon,
    title: "pages.landing.features.loyalty.title",
    copy: "pages.landing.features.loyalty.summary",
  },
  {
    icon: ChartUpIcon,
    title: "pages.landing.features.reports.title",
    copy: "pages.landing.features.reports.summary",
  },
] as const;

const questions = [
  {
    question: "pages.landing.questions.wifi.question",
    answer: "pages.landing.questions.wifi.answer",
  },
  {
    question: "pages.landing.questions.setup.question",
    answer: "pages.landing.questions.setup.answer",
  },
  {
    question: "pages.landing.questions.transfer.question",
    answer: "pages.landing.questions.transfer.answer",
  },
  {
    question: "pages.landing.questions.return.question",
    answer: "pages.landing.questions.return.answer",
  },
] as const;

const ReloadLink = ({ children }: { children?: React.ReactNode }) => (
  <a
    className="inline-flex min-h-11 items-center font-semibold underline"
    href="./"
  >
    {children}
  </a>
);

const Brand = () => {
  const { t } = useTranslation();
  return (
    <a
      className="inline-flex min-h-11 items-center gap-2 rounded-lg text-lg font-bold tracking-tight min-[24rem]:text-2xl"
      href="#top"
    >
      <span
        aria-hidden="true"
        className="bg-primary text-primary-foreground grid size-8 place-items-center rounded-xl font-extrabold min-[24rem]:size-10"
      >
        {t("common.brand").charAt(0)}
      </span>
      {t("common.brand")}
    </a>
  );
};

const PageLinks = () => {
  const { t } = useTranslation();
  const closeMenu = useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>) => {
      event.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
    },
    []
  );

  return links.map(({ href, label }) => (
    <a
      className="page-link inline-flex min-h-11 min-w-11 items-center font-medium md:justify-center"
      href={href}
      key={href}
      onClick={closeMenu}
    >
      {t(label)}
    </a>
  ));
};

const Header = () => {
  const { t } = useTranslation();
  return (
    <header
      className="page-width flex items-center justify-between gap-2 py-4 md:grid md:grid-cols-[1fr_auto_1fr] md:py-6"
      id="top"
    >
      <Brand />
      <nav
        aria-label={t("pages.landing.header.main")}
        className="hidden gap-4 md:flex lg:gap-10"
      >
        <PageLinks />
      </nav>
      <div className="flex items-center gap-1 justify-self-end lg:gap-4">
        <div className="hidden items-center gap-1 sm:flex">
          <LanguageSwitcher />
          {storageAvailable ? <ThemeToggle /> : null}
        </div>
        <a
          className={buttonVariants({
            size: "lg",
            className: "h-11 px-4 sm:px-6",
          })}
          href={registerUrl}
        >
          {t("pages.landing.header.getStarted")}
        </a>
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
        className="mobile-menu bg-popover text-popover-foreground rounded-2xl border px-6 py-3 shadow-lg"
        id="mobile-menu"
        popover="auto"
      >
        <PageLinks />
        <div className="flex items-center gap-1 sm:hidden">
          <LanguageSwitcher />
          {storageAvailable ? <ThemeToggle /> : null}
        </div>
      </nav>
    </header>
  );
};

const SetupLink = () => {
  const { t } = useTranslation();
  return (
    <a
      className={buttonVariants({ size: "lg", className: "register-link" })}
      href={registerUrl}
    >
      {t("pages.landing.setup")}
      <HugeiconsIcon
        aria-hidden="true"
        data-icon="inline-end"
        icon={ArrowRight02Icon}
        strokeWidth={2}
      />
    </a>
  );
};

const MarkedWord = ({ children }: { children?: React.ReactNode }) => (
  <span className="relative">
    {children}
    <svg
      aria-hidden="true"
      className="ink-stroke"
      fill="currentColor"
      viewBox="0 0 240 18"
    >
      <path d="M2 13C51 1 149-4 227 7Q245 10 237 13C168 5 87 8 8 17Q-3 18 2 13Z" />
    </svg>
  </span>
);

const Hero = () => {
  const { t } = useTranslation();
  return (
    <section
      aria-labelledby="promise"
      className="page-width hero grid items-center gap-10 lg:grid-cols-[1fr_1.12fr]"
    >
      <div className="flex flex-col items-start sm:max-lg:items-center sm:max-lg:text-center">
        <h1 className="hero-heading" id="promise">
          <Trans
            components={{
              accent: <span className="text-brand" />,
              marked: <MarkedWord />,
            }}
            i18nKey="pages.landing.hero.heading"
            t={t}
          />
        </h1>
        <p className="text-muted-foreground mt-6 max-w-[42ch] text-base leading-relaxed text-balance sm:mt-8 sm:text-lg xl:text-xl">
          {t("pages.landing.hero.description")}
        </p>
        <div className="hero-actions mt-8 flex flex-wrap gap-3">
          <SetupLink />
          <a
            className={cn(
              buttonVariants({ variant: "outline", size: "lg" }),
              "register-link"
            )}
            href="#demo"
          >
            <HugeiconsIcon
              aria-hidden="true"
              data-icon="inline-start"
              icon={PlayCircleIcon}
              strokeWidth={1.8}
            />
            {t("pages.landing.hero.tryDemo")}
          </a>
        </div>
      </div>
      <img
        alt={t("pages.landing.hero.image")}
        className="w-full max-w-xl justify-self-center lg:max-w-none"
        fetchPriority="high"
        height={1108}
        src="/coffee-kiosk.webp"
        width={1419}
      />
    </section>
  );
};

const Features = () => {
  const { t } = useTranslation();
  return (
    <section className="bg-accent" id="features">
      <h2 className="sr-only">{t("pages.landing.featureHeading")}</h2>
      <ul className="page-width grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:py-14">
        {features.map(({ icon, title, copy }) => (
          <li
            className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 lg:flex lg:flex-col lg:gap-3 lg:px-6 lg:first:ps-0 lg:last:pe-0 xl:px-9"
            key={title}
          >
            <HugeiconsIcon
              aria-hidden="true"
              className="text-brand row-span-2 lg:mb-1"
              icon={icon}
              size={36}
              strokeWidth={1.7}
            />
            <h3 className="text-xl font-semibold tracking-tight">{t(title)}</h3>
            <p className="text-muted-foreground max-w-xs text-pretty">
              {t(copy)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
};

const Questions = () => {
  const { t } = useTranslation();
  return (
    <section
      className="page-width grid gap-8 border-t py-16 md:grid-cols-[2fr_3fr] md:py-24"
      id="faq"
    >
      <h2 className="section-heading">{t("pages.landing.faqHeading")}</h2>
      <div>
        {questions.map(({ question, answer }) => (
          <details className="group border-b" key={question}>
            <summary className="flex items-center justify-between gap-4 py-5 text-lg font-semibold hover:underline">
              {t(question)}
              <HugeiconsIcon
                aria-hidden="true"
                className="text-brand shrink-0 group-open:rotate-45 motion-safe:transition-transform"
                icon={Add01Icon}
              />
            </summary>
            <p className="text-muted-foreground max-w-prose pb-6 leading-relaxed">
              {t(answer)}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
};

const ScrollFade = ({ children }: { children: React.ReactElement }) => {
  const reduceMotion = useReducedMotion() ?? true;

  if (reduceMotion) {
    return children;
  }

  return (
    <m.div
      initial={{ opacity: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      viewport={{ once: true, amount: 0.1 }}
      whileInView={{ opacity: 1 }}
    >
      {children}
    </m.div>
  );
};

const PageContent = () => {
  const { t } = useTranslation();
  return (
    <LazyMotion features={domAnimation}>
      <div className="landing bg-background text-foreground">
        <a
          className="focus:bg-background sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-10 focus:p-3"
          href="#main"
        >
          {t("pages.landing.skip")}
        </a>
        <Header />
        <main id="main">
          {storageAvailable ? null : (
            <p className="page-width bg-accent rounded-xl p-4" id="storage">
              <Trans
                components={{
                  reload: <ReloadLink />,
                }}
                i18nKey="pages.landing.storage"
                t={t}
              />
            </p>
          )}
          <ScrollFade>
            <Hero />
          </ScrollFade>
          <ScrollFade>
            <Features />
          </ScrollFade>
          <ScrollFade>
            <RegisterDemo />
          </ScrollFade>
          <ScrollFade>
            <Questions />
          </ScrollFade>
        </main>
        <ScrollFade>
          <footer className="bg-accent">
            <div className="page-width py-10">
              <div className="flex flex-col items-center justify-between gap-6 pb-8 sm:flex-row">
                <Brand />
                <SetupLink />
              </div>
              <div className="flex flex-col items-center justify-between gap-4 border-t pt-8 text-center sm:flex-row sm:gap-10 sm:text-start">
                <div className="max-w-lg">
                  <h2 className="text-xl font-semibold tracking-tight">
                    {t("pages.landing.footer.author")}
                  </h2>
                  <p className="text-muted-foreground mt-2 text-pretty">
                    {t("pages.landing.footer.story")}
                  </p>
                </div>
                <a
                  className="page-link text-brand inline-flex min-h-11 shrink-0 items-center font-semibold underline underline-offset-4"
                  href="https://github.com/farkhanmhd"
                >
                  {t("pages.landing.footer.github")}
                </a>
              </div>
            </div>
          </footer>
        </ScrollFade>
      </div>
    </LazyMotion>
  );
};

export const LandingPage = () => {
  if (!storageAvailable) {
    return <PageContent />;
  }

  return (
    <ThemeProvider storageKey="stockrilo-theme">
      <PageContent />
    </ThemeProvider>
  );
};
