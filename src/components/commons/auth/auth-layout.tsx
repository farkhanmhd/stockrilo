import type { PropsWithChildren } from "react";
import { useTranslation } from "react-i18next";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";

function Root({ children }: PropsWithChildren) {
  return (
    <ScrollArea className="bg-background h-dvh">
      <main className="flex min-h-dvh flex-col min-[801px]:flex-row">
        {children}
      </main>
    </ScrollArea>
  );
}

function Header({ children }: PropsWithChildren) {
  return (
    <header className="bg-card text-card-foreground flex flex-col justify-between gap-4 border-b p-6 wrap-anywhere min-[801px]:w-[42%] min-[801px]:shrink-0 min-[801px]:gap-10 min-[801px]:border-r min-[801px]:border-b-0 min-[801px]:p-[clamp(32px,5vw,88px)]">
      {children}
    </header>
  );
}

function BusinessName({ name }: { name?: string }) {
  if (name === undefined) {
    return <Skeleton className="h-9 w-3/4" />;
  }
  return (
    <h1 className="text-2xl leading-tight font-semibold tracking-tight text-balance min-[801px]:text-[clamp(1.875rem,3.75vw,3.75rem)]">
      {name}
    </h1>
  );
}

function LocalDate({ date = new Date() }: { date?: Date }) {
  const { i18n } = useTranslation();
  const locale = i18n.language.startsWith("id") ? "id-ID" : "en-GB";
  return (
    <time
      className="text-muted-foreground hidden border-t border-dashed pt-5 tabular-nums min-[801px]:block"
      dateTime={date.toISOString()}
    >
      {new Intl.DateTimeFormat(locale, { dateStyle: "full" }).format(date)}
    </time>
  );
}

function Content({ children }: PropsWithChildren) {
  return (
    <div className="flex min-w-0 flex-1 flex-col px-4 py-6 min-[801px]:p-[clamp(24px,5vw,56px)]">
      <Card className="m-auto w-full max-w-md gap-4 rounded-2xl border px-5 py-6 wrap-anywhere shadow-none min-[801px]:rounded-[20px] min-[801px]:p-[clamp(24px,4vw,36px)]">
        {children}
      </Card>
    </div>
  );
}

export const AuthLayout = { Root, Header, BusinessName, LocalDate, Content };
