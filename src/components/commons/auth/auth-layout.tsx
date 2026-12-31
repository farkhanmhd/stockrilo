import type { PropsWithChildren } from "react";
import { useTranslation } from "react-i18next";
import { Copyright } from "@/components/commons/copyright";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";

function Root({ children }: PropsWithChildren) {
  return (
    <ScrollArea className="bg-background h-dvh">
      <main className="flex min-h-dvh w-full flex-col lg:flex-row">
        {children}
      </main>
    </ScrollArea>
  );
}

function ReceiptPrinter() {
  return (
    <svg
      aria-hidden="true"
      className="hidden w-44 max-w-full self-end lg:block"
      fill="currentColor"
      viewBox="0 0 200 180"
    >
      <path
        className="text-foreground"
        d="m34 123 94-54 72 41v17l-82 47z"
        opacity=".14"
      />
      <path d="m24 84 76-44 84 48-76 44z" />
      <path d="m24 84 84 48v38l-84-48z" opacity=".82" />
      <path d="m108 132 76-44v38l-76 44z" opacity=".55" />
      <path className="text-primary" d="m65 73 9-5 64 37-9 5z" />
      <path d="M73 73V39Q73 20 61 12l12 3 7 8 7 0 7 8 7 0 7 8 7 0q13 8 13 28v38z" />
      <path
        className="text-primary"
        d="m84 44 32 18m-32-8 32 18m-32-8 17 10"
        fill="none"
        opacity=".55"
        stroke="currentColor"
        strokeWidth="3"
      />
      <circle className="text-primary" cx="93" cy="137" r="3" />
    </svg>
  );
}

function Header({ children }: PropsWithChildren) {
  return (
    <header className="lg:bg-primary lg:text-primary-foreground flex flex-col gap-3 px-4 pt-5 text-center wrap-anywhere sm:px-8 sm:pt-8 lg:w-1/3 lg:shrink-0 lg:justify-between lg:gap-10 lg:p-10 lg:text-start xl:p-12 2xl:p-16">
      <Brand />
      <div className="grid gap-5">{children}</div>
      <ReceiptPrinter />
    </header>
  );
}

function BusinessName({ name }: { name?: string }) {
  if (name === undefined) {
    return <Skeleton className="mx-auto h-9 w-3/4 max-w-md lg:mx-0" />;
  }
  return (
    <h1 className="text-xl leading-tight font-semibold tracking-tight text-balance sm:text-2xl lg:text-4xl xl:text-5xl">
      {name}
    </h1>
  );
}

function LocalDate({ date = new Date() }: { date?: Date }) {
  const { i18n } = useTranslation();
  const locale = i18n.language.startsWith("id") ? "id-ID" : "en-GB";
  return (
    <time
      className="hidden text-sm tabular-nums lg:block"
      dateTime={date.toISOString()}
    >
      {new Intl.DateTimeFormat(locale, { dateStyle: "full" }).format(date)}
    </time>
  );
}

function Content({ children }: PropsWithChildren) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-8 px-4 py-6 sm:px-8 sm:py-8 lg:px-12 xl:px-14">
      <div className="m-auto flex w-full max-w-md flex-col gap-5 wrap-anywhere">
        {children}
      </div>
      <footer>
        <Copyright />
      </footer>
    </div>
  );
}

function Brand() {
  const { t } = useTranslation();
  return (
    <a
      className="inline-flex min-h-11 items-center self-center rounded-sm text-xl font-bold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current lg:self-start"
      href="/"
    >
      {t("common.brand")}
    </a>
  );
}
export const AuthLayout = {
  Root,
  Header,
  BusinessName,
  LocalDate,
  Content,
};
