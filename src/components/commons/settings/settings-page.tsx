import type { ReactNode } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SettingsSection } from "./settings-group";

interface PageProps {
  children: ReactNode;
}

export function SettingsPage({ children }: PageProps) {
  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="mx-auto w-full max-w-3xl space-y-6 p-6">{children}</div>
    </ScrollArea>
  );
}

export function SettingsDetailContent({ children }: PageProps) {
  return (
    <ScrollArea className="min-h-0 flex-1">
      <SettingsSection className="mx-auto w-full max-w-3xl px-6 pb-6">
        {children}
      </SettingsSection>
    </ScrollArea>
  );
}
