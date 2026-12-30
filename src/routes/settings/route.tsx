import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { SettingsSidebar } from "@/components/commons/layouts/settings-sidebar";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";

function SettingsLayout() {
  const { t } = useTranslation();

  return (
    <TooltipProvider>
      <SidebarProvider className="[--sidebar-width:14rem]!" open>
        <SettingsSidebar />
        <SidebarInset className="min-w-0">
          <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4 md:hidden">
            <SidebarTrigger className="size-8 rounded-lg" />
            <span className="text-sm font-semibold">
              {t("layouts.sidebar.settings")}
            </span>
          </header>
          <main className="mx-auto w-full max-w-3xl flex-1 p-6">
            <Outlet />
          </main>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}

export const Route = createFileRoute("/settings")({
  component: SettingsLayout,
});
