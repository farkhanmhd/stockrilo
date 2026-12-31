import {
  ArrowRight02Icon,
  CheckmarkCircle02Icon,
  DatabaseBackupIcon,
  LaptopIcon,
  Tablet01Icon,
  WifiDisconnected01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useMotionValueEvent, useTransform } from "framer-motion";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { Reveal } from "./reveal";
import { useDemoCurrency } from "./use-demo-currency";
import { useLandingScroll } from "./use-landing-scroll";

function OfflineRegister() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-4">
      <img
        alt={t("pages.landing.hero.image")}
        className="w-full max-w-xl object-contain md:motion-safe:max-h-[52svh]"
        height={1108}
        loading="lazy"
        src="/coffee-kiosk.webp"
        width={1419}
      />
      <div className="flex flex-wrap items-center justify-center gap-3 font-medium">
        <Badge variant="secondary">
          <HugeiconsIcon
            aria-hidden="true"
            data-icon="inline-start"
            icon={WifiDisconnected01Icon}
          />
          {t("pages.landing.story.offline.status")}
        </Badge>
        {t("pages.landing.story.offline.register")}
      </div>
    </div>
  );
}

function SavedSale() {
  const { t } = useTranslation();
  const currency = useDemoCurrency();
  return (
    <div className="bg-muted grid aspect-[5/4] min-h-min w-full place-items-center rounded-[20px] p-4 md:rounded-[32px] md:motion-safe:max-h-[64svh]">
      <div className="bg-card text-card-foreground flex w-full max-w-sm flex-col gap-5 rounded-2xl p-5 shadow-lg lg:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">
            {t("components.registerDemo.sampleOrder")}
          </span>
          <Badge variant="secondary">
            {t("pages.landing.story.local.cash")}
          </Badge>
        </div>
        <div className="flex flex-col gap-1">
          <p>
            {t("components.registerDemo.orderItem", {
              quantity: 2,
              name: t("components.registerDemo.menu.americano"),
            })}
          </p>
          <p className="text-3xl font-semibold tracking-tight tabular-nums lg:text-4xl">
            {currency.format(36_000)}
          </p>
        </div>
        <div className="flex items-center gap-2 border-t border-dashed pt-4 text-sm">
          <HugeiconsIcon
            aria-hidden="true"
            className="text-primary shrink-0"
            icon={CheckmarkCircle02Icon}
            size={20}
          />
          {t("pages.landing.story.local.saved")}
        </div>
      </div>
    </div>
  );
}

function BackupTransfer() {
  const { t } = useTranslation();
  return (
    <div className="bg-muted flex aspect-[5/4] min-h-min w-full flex-col items-center justify-center gap-8 rounded-[20px] p-5 md:rounded-[32px] md:motion-safe:max-h-[64svh]">
      <div className="grid w-full max-w-md grid-cols-[1fr_auto_1fr] items-center justify-items-center gap-3 text-center text-sm font-medium lg:text-base">
        <HugeiconsIcon
          aria-hidden="true"
          className="size-14 lg:size-24"
          icon={LaptopIcon}
          strokeWidth={1.25}
        />
        <HugeiconsIcon
          aria-hidden="true"
          className="text-primary"
          icon={ArrowRight02Icon}
          size={32}
        />
        <HugeiconsIcon
          aria-hidden="true"
          className="size-14 lg:size-24"
          icon={Tablet01Icon}
          strokeWidth={1.25}
        />
        <span className="self-start text-balance">
          {t("pages.landing.story.transfer.export")}
        </span>
        <span className="col-start-3 self-start text-balance">
          {t("pages.landing.story.transfer.import")}
        </span>
      </div>
      <div className="bg-card text-card-foreground flex items-center gap-3 rounded-xl px-5 py-4 font-semibold shadow-sm">
        <HugeiconsIcon
          aria-hidden="true"
          className="text-primary shrink-0"
          icon={DatabaseBackupIcon}
          size={28}
        />
        {t("pages.landing.story.transfer.backup")}
      </div>
    </div>
  );
}

const stories = [
  { id: "offline", Visual: OfflineRegister },
  { id: "local", Visual: SavedSale },
  { id: "transfer", Visual: BackupTransfer },
] as const;

export function FeatureShowcase() {
  const { t } = useTranslation();
  const { target: section, progress } = useLandingScroll("stories");
  // Each equal-height row owns the visual while it crosses the viewport center.
  const row = useTransform(progress, (value) =>
    Math.min(stories.length - 1, Math.floor(value * stories.length))
  );
  const [active, setActive] = useState(0);
  useMotionValueEvent(row, "change", setActive);

  return (
    <section className="landing-section bg-background">
      <div
        className="landing-container grid gap-y-16 md:grid-cols-[1.2fr_1fr] md:gap-x-[6%] md:motion-safe:auto-rows-fr md:motion-safe:gap-y-0"
        ref={section}
      >
        {stories.map(({ id, Visual }, index) => (
          <div className="flex min-w-0 flex-col gap-8 md:contents" key={id}>
            <div className="flex min-w-0 flex-col justify-center md:motion-safe:col-start-2 md:motion-safe:min-h-[70svh]">
              <Reveal>
                <h2 className="landing-feature-title">
                  {t(`pages.landing.story.${id}.title`)}
                </h2>
                <p className="landing-body mt-5 max-w-[42ch] text-pretty">
                  {t(`pages.landing.story.${id}.copy`)}
                </p>
              </Reveal>
            </div>
            <div
              className="grid min-w-0 place-items-center md:motion-safe:sticky md:motion-safe:top-[15svh] md:motion-safe:col-start-1 md:motion-safe:row-start-1 md:motion-safe:row-end-4 md:motion-safe:min-h-[70svh] md:motion-safe:self-start md:motion-safe:transition-[opacity,scale,visibility] md:motion-safe:duration-500 md:motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] md:motion-safe:data-[active=false]:invisible md:motion-safe:data-[active=false]:scale-95 md:motion-safe:data-[active=false]:opacity-0"
              data-active={active === index}
            >
              <Visual />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
