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
import { createFileRoute, Link } from "@tanstack/react-router";
import { domAnimation, LazyMotion, m, useReducedMotion } from "framer-motion";
import { useCallback } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Copyright } from "@/components/commons/copyright";
import { ThemeToggle } from "@/components/commons/themes/theme-provider";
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
const registerUrl = storageAvailable ? "/setup" : "#storage";

const links = [
  { href: "#features", label: "pages.landing.header.links.features" },
  { href: "#demo", label: "pages.landing.header.links.demo" },
  { href: "#faq", label: "pages.landing.header.links.faq" },
] as const;

const features = [
  {
    icon: CashierIcon,
    title: "pages.landing.features.sale.title",
    copy: "pages.landing.features.sale.copy",
  },
  {
    icon: PackageIcon,
    title: "pages.landing.features.stock.title",
    copy: "pages.landing.features.stock.copy",
  },
  {
    icon: UserGroupIcon,
    title: "pages.landing.features.loyalty.title",
    copy: "pages.landing.features.loyalty.copy",
  },
  {
    icon: ChartUpIcon,
    title: "pages.landing.features.reports.title",
    copy: "pages.landing.features.reports.copy",
  },
] as const;

const steps = [
  {
    number: "01",
    title: "pages.landing.steps.open.title",
    copy: "pages.landing.steps.open.copy",
  },
  {
    number: "02",
    title: "pages.landing.steps.catalog.title",
    copy: "pages.landing.steps.catalog.copy",
  },
  {
    number: "03",
    title: "pages.landing.steps.sell.title",
    copy: "pages.landing.steps.sell.copy",
  },
] as const;

const questions = [
  {
    question: "pages.landing.questions.price.question",
    answer: "pages.landing.questions.price.answer",
  },
  {
    question: "pages.landing.questions.wifi.question",
    answer: "pages.landing.questions.wifi.answer",
  },
  {
    question: "pages.landing.questions.printer.question",
    answer: "pages.landing.questions.printer.answer",
  },
  {
    question: "pages.landing.questions.data.question",
    answer: "pages.landing.questions.data.answer",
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
      className="hover:text-primary active:text-primary inline-flex min-h-11 min-w-11 items-center font-medium underline-offset-4 hover:underline active:underline md:justify-center"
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
      className="container mx-auto flex items-center justify-between gap-2 px-5 py-4 sm:px-12 md:grid md:grid-cols-[1fr_auto_1fr] md:py-6"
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
        className="bg-popover text-popover-foreground rounded-2xl border px-6 py-3 shadow-lg open:ms-auto open:me-4 open:mt-18 open:mb-auto open:grid open:min-w-48"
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
    <Link
      className={buttonVariants({
        size: "lg",
        className: "h-14 gap-2.5 px-6 text-base font-semibold max-sm:w-full",
      })}
      to="/setup"
    >
      {t("pages.landing.setup")}
      <HugeiconsIcon
        aria-hidden="true"
        data-icon="inline-end"
        icon={ArrowRight02Icon}
        strokeWidth={2}
      />
    </Link>
  );
};

const MarkedWord = ({ children }: { children?: React.ReactNode }) => (
  <span className="relative">
    {children}
    <svg
      aria-hidden="true"
      className="absolute inset-s-0 bottom-[-0.05em] w-full -rotate-1"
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
      className="container mx-auto grid items-center gap-10 px-5 pt-10 pb-14 sm:px-12 lg:grid-cols-[1fr_1.12fr] lg:pt-16 lg:pb-24"
    >
      <div className="flex flex-col items-start sm:max-lg:items-center sm:max-lg:text-center">
        <h1
          className="text-5xl leading-none font-bold tracking-tight sm:text-6xl lg:text-7xl xl:text-8xl"
          id="promise"
        >
          <Trans
            components={{
              accent: <span className="text-primary" />,
              marked: <MarkedWord />,
            }}
            i18nKey="pages.landing.hero.heading"
            t={t}
          />
        </h1>
        <p className="text-muted-foreground mt-6 max-w-[42ch] text-base leading-relaxed text-balance sm:mt-8 sm:text-lg xl:text-xl">
          {t("pages.landing.hero.description")}
        </p>
        <div className="mt-8 flex flex-wrap gap-3 max-sm:w-full">
          <SetupLink />
          <a
            className={cn(
              buttonVariants({ variant: "outline", size: "lg" }),
              "h-14 gap-2.5 px-6 text-base font-semibold max-sm:w-full"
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
        <p className="text-muted-foreground mt-4 text-sm">
          {t("pages.landing.hero.benefits")}
        </p>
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
    <section className="bg-accent text-accent-foreground" id="features">
      <h2 className="sr-only">{t("pages.landing.featureHeading")}</h2>
      <ul className="container mx-auto grid gap-8 px-5 py-12 sm:grid-cols-2 sm:px-12 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:py-14">
        {features.map(({ icon, title, copy }) => (
          <li
            className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 lg:flex lg:flex-col lg:gap-3 lg:px-6 lg:first:ps-0 lg:last:pe-0 xl:px-9"
            key={title}
          >
            <HugeiconsIcon
              aria-hidden="true"
              className="text-primary row-span-2 lg:mb-1"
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

const HowItWorks = () => {
  const { t } = useTranslation();
  return (
    <section
      className="container mx-auto px-5 py-16 sm:px-12 md:py-24"
      id="how-it-works"
    >
      <div className="max-w-2xl">
        <h2 className="text-3xl leading-tight font-bold tracking-tight sm:text-4xl lg:text-5xl">
          {t("pages.landing.howItWorks")}
        </h2>
        <p className="text-muted-foreground mt-4 text-base leading-relaxed text-pretty sm:text-lg">
          {t("pages.landing.audience")}
        </p>
      </div>
      <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-10">
        {steps.map(({ number, title, copy }) => (
          <li className="border-t pt-6" key={number}>
            <span className="text-primary font-mono text-sm font-semibold">
              {number}
            </span>
            <h3 className="mt-2 text-xl font-semibold tracking-tight">
              {t(title)}
            </h3>
            <p className="text-muted-foreground mt-2 text-pretty">{t(copy)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
};

const Questions = () => {
  const { t } = useTranslation();
  return (
    <section
      className="container mx-auto grid gap-8 border-t px-5 py-16 sm:px-12 md:grid-cols-[2fr_3fr] md:py-24"
      id="faq"
    >
      <h2 className="text-3xl leading-tight font-bold tracking-tight sm:text-4xl lg:text-5xl">
        {t("pages.landing.faqHeading")}
      </h2>
      <div>
        {questions.map(({ question, answer }) => (
          <details className="group border-b" key={question}>
            <summary className="flex cursor-pointer items-center justify-between gap-4 py-5 text-lg font-semibold hover:underline">
              {t(question)}
              <HugeiconsIcon
                aria-hidden="true"
                className="text-primary shrink-0 group-open:rotate-45 motion-safe:transition-transform"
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
      transition={{ duration: 0.4, delay: 0.15, ease: "easeOut" }}
      viewport={{ once: true, amount: 0.1 }}
      whileInView={{ opacity: 1 }}
    >
      {children}
    </m.div>
  );
};

const LandingPage = () => {
  const { t } = useTranslation();
  return (
    <LazyMotion features={domAnimation}>
      <div className="bg-background text-foreground">
        <a
          className="focus:bg-background sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-10 focus:p-3"
          href="#main"
        >
          {t("pages.landing.skip")}
        </a>
        <Header />
        <main id="main">
          {storageAvailable ? null : (
            <p
              className="bg-accent text-accent-foreground container mx-auto rounded-xl p-4"
              id="storage"
            >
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
            <HowItWorks />
          </ScrollFade>
          <ScrollFade>
            <RegisterDemo />
          </ScrollFade>
          <ScrollFade>
            <Questions />
          </ScrollFade>
        </main>
        <ScrollFade>
          <footer className="bg-accent text-accent-foreground">
            <div className="container mx-auto px-5 py-10 sm:px-12">
              <div className="flex flex-col items-center justify-between gap-6 pb-8 text-center sm:flex-row sm:text-start">
                <div>
                  <Brand />
                  <p className="text-muted-foreground mt-2 text-pretty">
                    {t("pages.landing.footer.ready")}
                  </p>
                </div>
                <SetupLink />
              </div>
              <div className="flex flex-col items-center justify-between gap-4 border-t py-8 text-center sm:flex-row sm:gap-10 sm:text-start">
                <div className="max-w-lg">
                  <h2 className="text-xl font-semibold tracking-tight">
                    {t("pages.landing.footer.author")}
                  </h2>
                  <p className="text-muted-foreground mt-2 text-pretty">
                    {t("pages.landing.footer.story")}
                  </p>
                </div>
                <a
                  className="text-primary inline-flex min-h-11 shrink-0 items-center font-semibold underline underline-offset-4"
                  href="https://github.com/farkhanmhd"
                >
                  {t("pages.landing.footer.github")}
                </a>
              </div>
              <Copyright />
            </div>
          </footer>
        </ScrollFade>
      </div>
    </LazyMotion>
  );
};

export const Route = createFileRoute("/")({
  component: LandingPage,
});
