import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import type { SetupProps } from "./navigation";
import { SetupLink } from "./navigation";
import { Reveal } from "./reveal";

const steps = ["open", "catalog", "sell"] as const;
const questions = [
  "price",
  "wifi",
  "printer",
  "data",
  "setup",
  "transfer",
  "return",
] as const;

export function HowItWorks() {
  const { t } = useTranslation();
  return (
    <section className="landing-section bg-muted" id="how-it-works">
      <div className="landing-container">
        <Reveal>
          <h2 className="landing-heading">{t("pages.landing.howItWorks")}</h2>
          <p className="landing-body text-foreground/75 mt-5 max-w-xl text-pretty">
            {t("pages.landing.audience")}
          </p>
        </Reveal>
        <ol className="mt-12 grid gap-10 md:mt-20 md:grid-cols-3 lg:gap-16">
          {steps.map((step, index) => (
            <li key={step}>
              <Reveal delay={index * 0.1}>
                <span
                  aria-hidden="true"
                  className="text-muted-foreground block text-6xl font-medium tracking-tighter lg:text-8xl"
                >
                  0{index + 1}
                </span>
                <h3 className="landing-subtitle mt-4 md:mt-7">
                  {t(`pages.landing.steps.${step}.title`)}
                </h3>
                <p className="landing-body text-foreground/75 mt-3 text-pretty">
                  {t(`pages.landing.steps.${step}.copy`)}
                </p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function LandingFAQ() {
  const { t } = useTranslation();
  const animateDisclosure = useCallback((summary: HTMLElement | null) => {
    if (!summary) {
      return;
    }
    const details = summary.parentElement;
    const answer = summary.nextElementSibling;
    if (
      !(details instanceof HTMLDetailsElement && answer instanceof HTMLElement)
    ) {
      return;
    }
    let running: Animation | undefined;
    const toggle = (event: MouseEvent) => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        running?.cancel();
        running = undefined;
        details.removeAttribute("data-closing");
        return;
      }

      // Keep the native disclosure open until its closing animation finishes.
      event.preventDefault();
      const closing = details.open && !details.hasAttribute("data-closing");
      details.toggleAttribute("data-closing", closing);
      details.open = true;
      if (running) {
        running.reverse();
        return;
      }
      running = answer.animate(
        [
          { gridTemplateRows: "0fr", opacity: 0 },
          { gridTemplateRows: "1fr", opacity: 1 },
        ],
        {
          duration: 250,
          fill: "both",
          easing: "ease-in-out",
          direction: closing ? "reverse" : "normal",
        }
      );
      running.onfinish = () => {
        if (details.hasAttribute("data-closing")) {
          details.open = false;
          details.removeAttribute("data-closing");
        }
        running?.cancel();
        running = undefined;
      };
    };
    summary.addEventListener("click", toggle);
    return () => {
      summary.removeEventListener("click", toggle);
      running?.cancel();
    };
  }, []);
  return (
    <section
      className="landing-section landing-container max-w-[53.75rem]"
      id="faq"
    >
      <Reveal>
        <h2 className="landing-heading mb-10 text-center md:mb-16">
          {t("pages.landing.faqHeading")}
        </h2>
      </Reveal>
      {questions.map((key) => (
        <details className="border-b" key={key}>
          <summary
            className="flex cursor-pointer items-center justify-between gap-4 py-6 text-lg font-semibold tracking-tight underline-offset-4 hover:underline md:text-xl"
            ref={animateDisclosure}
          >
            {t(`pages.landing.questions.${key}.question`)}
            <HugeiconsIcon
              aria-hidden="true"
              className="text-primary shrink-0 motion-safe:transition-transform motion-safe:duration-250"
              icon={Add01Icon}
            />
          </summary>
          <div className="grid">
            <div className="overflow-hidden">
              <p className="landing-body text-muted-foreground max-w-prose pb-6">
                {t(`pages.landing.questions.${key}.answer`)}
              </p>
            </div>
          </div>
        </details>
      ))}
    </section>
  );
}

export function LandingCTA({ storageAvailable }: SetupProps) {
  const { t } = useTranslation();
  return (
    <section className="landing-section bg-muted text-center">
      <div className="landing-container">
        <Reveal distance={16}>
          <h2 className="landing-heading mx-auto mb-8 max-w-[24ch]">
            {t("pages.landing.footer.ready")}
          </h2>
          <SetupLink placement="closing" storageAvailable={storageAvailable} />
          <p className="text-foreground/75 mt-5 text-balance">
            {t("pages.landing.hero.benefits")}
          </p>
        </Reveal>
      </div>
    </section>
  );
}
