import type { LinkProps } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { BackButton } from "@/components/commons/back-button";

interface SettingsDetailHeaderProps {
  backLabel: string;
  children?: ReactNode;
  title: string;
  to: LinkProps["to"];
}

export function SettingsDetailHeader({
  backLabel,
  children,
  title,
  to,
}: SettingsDetailHeaderProps) {
  return (
    <header className="mx-auto w-full max-w-3xl shrink-0 space-y-6 px-6 pt-6">
      <div className="flex items-center gap-2 last:pb-6">
        <BackButton aria-label={backLabel} to={to} />
        <h1 className="text-xl font-semibold">{title}</h1>
      </div>
      {children}
    </header>
  );
}
