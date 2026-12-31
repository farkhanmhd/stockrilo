import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { LinkProps } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import type * as React from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

function SettingsSection({
  className,
  ...props
}: React.ComponentProps<"section">) {
  return <section className={cn("space-y-2", className)} {...props} />;
}

function SettingsSectionTitle({
  className,
  ...props
}: React.ComponentProps<"h2">) {
  return (
    <h2
      className={cn(
        "text-muted-foreground px-1 text-xs font-medium",
        className
      )}
      {...props}
    />
  );
}

function SettingsGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("divide-border bg-accent divide-y rounded-2xl", className)}
      {...props}
    />
  );
}

function SettingsRow({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex min-h-12 items-center justify-between gap-4 px-4 py-2.5",
        className
      )}
      {...props}
    />
  );
}

function SettingsRowLabel({
  children,
  className,
  htmlFor,
  ...props
}: React.ComponentProps<typeof Label>) {
  return (
    <Label
      className={cn("shrink-0 text-sm font-normal", className)}
      htmlFor={htmlFor}
      {...props}
    >
      {children}
    </Label>
  );
}

function SettingsRowValue({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "text-muted-foreground flex min-w-0 flex-1 items-center justify-end text-right text-sm",
        className
      )}
      {...props}
    />
  );
}

function SettingsRowInput({
  className,
  ...props
}: React.ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "text-foreground placeholder:text-muted-foreground w-full bg-transparent text-right text-sm outline-none focus:outline-none focus-visible:ring-0",
        className
      )}
      {...props}
    />
  );
}

function SettingsRowSelect({
  className,
  ...props
}: React.ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "text-foreground bg-transparent text-right text-sm outline-none focus:outline-none focus-visible:ring-0",
        className
      )}
      {...props}
    />
  );
}

function SettingsActionRow({
  children,
  className,
  ...props
}: React.ComponentProps<"button">) {
  return (
    <button
      {...props}
      className={cn(
        "hover:bg-accent/50 focus-visible:ring-ring flex min-h-12 w-full items-center justify-between gap-4 rounded-2xl px-4 py-2.5 text-left text-sm font-medium transition-colors focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      type="button"
    >
      {children}
      <HugeiconsIcon
        aria-hidden="true"
        className="text-muted-foreground size-4 shrink-0"
        icon={ArrowRight01Icon}
        strokeWidth={1.8}
      />
    </button>
  );
}

interface SettingsLinkRowProps {
  children: React.ReactNode;
  label: string;
  to: LinkProps["to"];
}
function SettingsLinkRow({ to, label, children }: SettingsLinkRowProps) {
  return (
    <Link
      className="hover:bg-accent/50 block transition-colors last:rounded-b-2xl"
      to={to}
    >
      <SettingsRow>
        <span className="shrink-0 text-sm font-medium">{label}</span>
        <SettingsRowValue className="gap-1.5">
          {children}
          <HugeiconsIcon
            aria-hidden="true"
            className="size-4 shrink-0"
            icon={ArrowRight01Icon}
            strokeWidth={1.8}
          />
        </SettingsRowValue>
      </SettingsRow>
    </Link>
  );
}

export {
  SettingsActionRow,
  SettingsGroup,
  SettingsLinkRow,
  SettingsRow,
  SettingsRowInput,
  SettingsRowLabel,
  SettingsRowSelect,
  SettingsRowValue,
  SettingsSection,
  SettingsSectionTitle,
};
