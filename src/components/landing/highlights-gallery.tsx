import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  GiftIcon,
  ReceiptTextIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { cn } from "cn";
import type { AnimationPlaybackControls } from "framer-motion";
import { animate, useReducedMotion } from "framer-motion";
import type { KeyboardEvent, PropsWithChildren } from "react";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Reveal } from "./reveal";
import { useDemoCurrency } from "./use-demo-currency";

function ReceiptPreview() {
  const { t } = useTranslation();
  const currency = useDemoCurrency();
  return (
    <>
      <CardHeader>
        <CardTitle>
          <span className="flex items-center gap-2">
            <HugeiconsIcon
              aria-hidden="true"
              className="text-primary"
              icon={ReceiptTextIcon}
            />
            {t("pages.landing.highlights.receipt")}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex justify-between gap-2">
          <div>
            {t("components.registerDemo.orderItem", {
              quantity: 2,
              name: t("components.registerDemo.menu.americano"),
            })}
            <p className="text-muted-foreground">
              {t("pages.landing.highlights.modifier")}
            </p>
          </div>
          <span className="whitespace-nowrap">{currency.format(36_000)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>
            {t("components.registerDemo.orderItem", {
              quantity: 1,
              name: t("components.registerDemo.menu.cookiesCheesecake"),
            })}
          </span>
          <span className="whitespace-nowrap">{currency.format(20_000)}</span>
        </div>
        <Separator />
        <p className="flex justify-between gap-2 text-lg font-semibold">
          {t("common.total")}
          <span>{currency.format(56_000)}</span>
        </p>
      </CardContent>
    </>
  );
}

function StockPreview() {
  const { t } = useTranslation();
  return (
    <>
      <CardHeader>
        <CardTitle id="stock-preview-title">
          {t("pages.landing.highlights.inventory")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <table
          aria-labelledby="stock-preview-title"
          className="w-full text-right"
        >
          <thead className="text-muted-foreground">
            <tr>
              <td />
              <th className="px-2 pb-3 font-normal" scope="col">
                {t("pages.landing.highlights.before")}
              </th>
              <th className="pb-3 font-normal" scope="col">
                {t("pages.landing.highlights.after")}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            <tr>
              <th className="py-4 text-left font-medium" scope="row">
                {t("pages.landing.highlights.coffee")}
              </th>
              <td className="px-2 whitespace-nowrap">
                {t("pages.landing.highlights.grams", { amount: 500 })}
              </td>
              <td className="text-lg font-semibold whitespace-nowrap">
                {t("pages.landing.highlights.grams", { amount: 464 })}
              </td>
            </tr>
            <tr>
              <th className="py-4 text-left font-medium" scope="row">
                {t("components.registerDemo.menu.cookiesCheesecake")}
              </th>
              <td className="px-2">8</td>
              <td className="text-lg font-semibold">7</td>
            </tr>
          </tbody>
        </table>
      </CardContent>
    </>
  );
}

function RewardsPreview() {
  const { t } = useTranslation();
  return (
    <>
      <CardHeader>
        <CardTitle>{t("pages.landing.highlights.balance")}</CardTitle>
        <p className="text-3xl font-semibold tracking-tight">
          {t("pages.landing.highlights.points", { amount: 256 })}
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="flex justify-between gap-2">
          {t("pages.landing.highlights.earned")}
          <span className="font-semibold">+56</span>
        </p>
        <Separator />
        <div className="flex items-center gap-2">
          <HugeiconsIcon
            aria-hidden="true"
            className="text-primary shrink-0"
            icon={GiftIcon}
          />
          <p className="flex-1">{t("pages.landing.highlights.reward")}</p>
          <span className="font-semibold">
            {t("pages.landing.highlights.points", { amount: 200 })}
          </span>
        </div>
      </CardContent>
    </>
  );
}

const sales = [
  { hour: 9, amount: 54_000 },
  { hour: 10, amount: 82_000 },
  { hour: 11, amount: 68_000 },
  { hour: 12, amount: 127_000 },
  { hour: 13, amount: 95_000 },
  { hour: 14, amount: 156_000 },
  { hour: 15, amount: 56_000 },
];
const peak = Math.max(...sales.map(({ amount }) => amount));
const total = sales.reduce((sum, { amount }) => sum + amount, 0);

function SalesPreview() {
  const { t } = useTranslation();
  const currency = useDemoCurrency();
  return (
    <>
      <CardHeader>
        <CardTitle>{t("pages.landing.highlights.sales")}</CardTitle>
        <p className="text-3xl font-semibold tracking-tight">
          {currency.format(total)}
        </p>
      </CardHeader>
      <CardContent>
        <dl
          aria-label={t("pages.landing.highlights.hourly")}
          className="flex gap-2"
        >
          {sales.map(({ hour, amount }) => (
            <div
              className="flex flex-1 flex-col-reverse gap-2 text-center"
              key={hour}
            >
              <dt>{hour}</dt>
              <dd className="flex h-24 items-end">
                <span className="sr-only">{currency.format(amount)}</span>
                <span
                  className={cn(
                    "w-full",
                    amount === peak
                      ? "bg-foreground rounded-t-md"
                      : "bg-chart-2 rounded-t-sm"
                  )}
                  style={{ height: `${(amount / peak) * 100}%` }}
                />
              </dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </>
  );
}

const highlights = [
  { id: "sale", Preview: ReceiptPreview },
  { id: "stock", Preview: StockPreview },
  { id: "loyalty", Preview: RewardsPreview },
  { id: "reports", Preview: SalesPreview },
] as const;

function useGalleryState() {
  const track = useRef<HTMLUListElement>(null);
  const animation = useRef<AnimationPlaybackControls | null>(null);
  const destination = useRef(0);
  const [active, setActive] = useState(0);
  const reducedMotion = useReducedMotion();

  const selectSlide = useCallback((index: number) => {
    if (index !== destination.current) {
      destination.current = index;
      setActive(index);
    }
  }, []);

  const syncScroll = useCallback(() => {
    const list = track.current;
    if (!list || animation.current) {
      return;
    }
    // Slides have equal widths and the second offset includes the gap.
    const second = list.children.item(1);
    if (second instanceof HTMLElement && second.offsetLeft > 0) {
      const nearest = Math.round(list.scrollLeft / second.offsetLeft);
      selectSlide(Math.max(0, Math.min(nearest, highlights.length - 1)));
    }
  }, [selectSlide]);

  useEffect(() => {
    syncScroll();
    return () => {
      animation.current?.stop();
    };
  }, [syncScroll]);

  const stop = useCallback(() => {
    animation.current?.stop();
    animation.current = null;
    track.current?.style.removeProperty("scroll-snap-type");
    syncScroll();
  }, [syncScroll]);

  const navigate = useCallback(
    (direction: number) => {
      const index = destination.current + direction;
      const list = track.current;
      const slide = list?.children.item(index);
      if (!(list && slide instanceof HTMLElement)) {
        return;
      }
      animation.current?.stop();
      selectSlide(index);
      if (reducedMotion) {
        animation.current = null;
        list.style.removeProperty("scroll-snap-type");
        list.scrollLeft = slide.offsetLeft;
        return;
      }

      // Native snapping would round each animation frame to a slide boundary.
      list.style.scrollSnapType = "none";
      animation.current = animate(list.scrollLeft, slide.offsetLeft, {
        duration: 0.45,
        ease: [0.22, 1, 0.36, 1],
        onUpdate(left) {
          list.scrollLeft = left;
        },
        onComplete() {
          animation.current = null;
          list.style.removeProperty("scroll-snap-type");
          syncScroll();
        },
      });
    },
    [reducedMotion, selectSlide, syncScroll]
  );

  const previous = useCallback(() => navigate(-1), [navigate]);
  const next = useCallback(() => navigate(1), [navigate]);
  const handleKey = useCallback(
    (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) {
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        previous();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        next();
      }
    },
    [previous, next]
  );

  return {
    state: { active },
    actions: { stop, syncScroll, previous, next, handleKey },
    meta: { track },
  };
}

const GalleryContext = createContext<ReturnType<typeof useGalleryState> | null>(
  null
);
function useGallery() {
  const value = use(GalleryContext);
  if (!value) {
    throw new Error("Missing Gallery provider");
  }
  return value;
}

function Root({ children }: PropsWithChildren) {
  const value = useGalleryState();
  return (
    <GalleryContext value={value}>
      <section
        aria-labelledby="highlights-title"
        className="landing-section bg-muted"
        id="features"
        onKeyDownCapture={value.actions.handleKey}
      >
        <div className="landing-container">{children}</div>
      </section>
    </GalleryContext>
  );
}
function Track() {
  const {
    actions: { stop, syncScroll },
    meta: { track },
  } = useGallery();
  const { t } = useTranslation();
  return (
    <ul
      aria-labelledby="highlights-title"
      className="focus-visible:outline-ring relative mt-10 flex snap-x snap-mandatory [scrollbar-width:none] gap-6 overflow-x-auto overscroll-x-contain rounded-[20px] focus-visible:outline-2 focus-visible:outline-offset-4 md:mt-16 md:rounded-[32px] md:pr-[14%]"
      id="highlights"
      onPointerDown={stop}
      onScroll={syncScroll}
      onWheel={stop}
      ref={track}
    >
      {highlights.map(({ id, Preview }) => (
        <li
          className="bg-background grid min-w-0 shrink-0 basis-full snap-start grid-cols-1 items-center gap-8 rounded-[20px] px-4 py-8 sm:p-10 md:rounded-[32px] lg:min-h-112 lg:grid-cols-2 lg:p-14"
          key={id}
        >
          <div className="flex flex-col gap-4">
            <h3 className="landing-feature-title">
              {t(`pages.landing.features.${id}.title`)}
            </h3>
            <p className="landing-body text-muted-foreground max-w-[34ch]">
              {t(`pages.landing.features.${id}.summary`)}
            </p>
          </div>
          <div className="sm:bg-primary/10 mx-auto flex w-full max-w-md items-center justify-center rounded-3xl tabular-nums sm:p-6 xl:p-8">
            <Card className="w-full max-w-sm" size="sm">
              <Preview />
            </Card>
          </div>
        </li>
      ))}
    </ul>
  );
}
function Status() {
  const {
    state: { active },
  } = useGallery();
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-2">
      <span aria-live="polite" className="sr-only">
        {t("pages.landing.highlights.position", {
          current: active + 1,
          total: highlights.length,
        })}{" "}
        {t(`pages.landing.features.${highlights[active].id}.title`)}
      </span>
      {highlights.map(({ id }, index) => (
        <span
          aria-hidden="true"
          className={cn(
            "h-2 rounded-full",
            index === active ? "bg-primary w-6" : "bg-muted-foreground w-2"
          )}
          key={id}
        />
      ))}
    </div>
  );
}
function Controls() {
  const {
    state: { active },
    actions: { previous, next },
  } = useGallery();
  const { t } = useTranslation();
  return (
    <div className="flex gap-2">
      <Button
        aria-controls="highlights"
        aria-label={t("pages.landing.highlights.previous")}
        className="size-11 data-disabled:opacity-50"
        disabled={active === 0}
        focusableWhenDisabled
        onClick={previous}
        size="icon-lg"
        type="button"
        variant="outline"
      >
        <HugeiconsIcon aria-hidden="true" icon={ArrowLeft01Icon} />
      </Button>
      <Button
        aria-controls="highlights"
        aria-label={t("pages.landing.highlights.next")}
        className="size-11 data-disabled:opacity-50"
        disabled={active === highlights.length - 1}
        focusableWhenDisabled
        onClick={next}
        size="icon-lg"
        type="button"
        variant="outline"
      >
        <HugeiconsIcon aria-hidden="true" icon={ArrowRight01Icon} />
      </Button>
    </div>
  );
}
export const Gallery = { Root, Track, Status, Controls };
export function HighlightsGallery() {
  const { t } = useTranslation();
  return (
    <Gallery.Root>
      <Reveal>
        <h2 className="landing-heading" id="highlights-title">
          {t("pages.landing.highlights.heading")}
        </h2>
      </Reveal>
      <Gallery.Track />
      <div className="mt-6 flex items-center justify-between gap-3">
        <Gallery.Status />
        <Gallery.Controls />
      </div>
    </Gallery.Root>
  );
}
