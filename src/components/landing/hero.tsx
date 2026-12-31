import { ArrowRight02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { m, useTransform } from "framer-motion";
import { useCallback, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { RegisterDemo } from "@/components/register-demo";
import type { SetupProps } from "./navigation";
import { SetupLink } from "./navigation";
import { Reveal } from "./reveal";
import { useLandingScroll } from "./use-landing-scroll";

export function LandingHero({ storageAvailable }: SetupProps) {
  const { t } = useTranslation();
  return (
    <section
      aria-labelledby="promise"
      className="landing-container pt-12 pb-10 text-center md:pt-[clamp(2rem,6vh,6rem)] md:pb-[clamp(2rem,5vh,4rem)]"
    >
      <Reveal distance={24} duration={0.8}>
        <p className="mb-3 text-xl font-semibold tracking-tight md:text-2xl">
          {t("common.brand")}
        </p>
        <h1 className="landing-promise" id="promise">
          <Trans
            components={{ accent: <span className="text-primary block" /> }}
            i18nKey="pages.landing.hero.heading"
            t={t}
          />
        </h1>
      </Reveal>
      <Reveal delay={0.12} distance={16} duration={0.6}>
        <p className="landing-description text-muted-foreground mx-auto mt-5 max-w-[48ch] text-balance md:mt-6">
          {t("pages.landing.hero.description")}
        </p>
      </Reveal>
      <Reveal delay={0.24} distance={12} duration={0.5}>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 md:mt-8 md:gap-x-8">
          <SetupLink placement="hero" storageAvailable={storageAvailable} />
          <a
            className="text-primary inline-flex min-h-12 items-center gap-1.5 font-medium underline-offset-4 hover:underline active:underline md:text-lg"
            href="#demo"
          >
            {t("pages.landing.hero.tryDemo")}
            <HugeiconsIcon
              aria-hidden="true"
              icon={ArrowRight02Icon}
              size={20}
              strokeWidth={2}
            />
          </a>
        </div>
      </Reveal>
    </section>
  );
}

export function RegisterShowcase() {
  const [settled, setSettled] = useState(false);
  const { target, progress } = useLandingScroll("register", settled);
  const scale = useTransform(progress, [0, 1], [0.92, 1]);
  const rotateX = useTransform(progress, [0, 1], [6, 0]);
  const settle = useCallback(() => setSettled(true), []);
  return (
    <div className="landing-container pb-[var(--section-space)]" ref={target}>
      <m.div
        className="landing-register mx-auto max-w-[70rem]"
        data-settled={settled}
        onFocusCapture={settle}
        onPointerMove={settled ? undefined : settle}
        style={{ scale, rotateX, transformPerspective: 1400 }}
      >
        <RegisterDemo />
      </m.div>
    </div>
  );
}
