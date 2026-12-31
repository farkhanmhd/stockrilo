import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { requireSession, SessionProvider } from "@/components/auth/session";
import { AppSidebar } from "@/components/commons/layouts/app-sidebar";
import { MobileDock } from "@/components/commons/layouts/mobile-dock";
import { SettingsSidebar } from "@/components/commons/layouts/settings-sidebar";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useIsMobile } from "@/hooks/use-mobile";

function SettingsLayout() {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const [menu, setMenu] = useState<"settings" | "app" | null>(null);
  const changeOpen = useCallback((open: boolean) => {
    setMenu(open ? "settings" : null);
  }, []);
  const showApp = useCallback(() => {
    setMenu("app");
  }, []);
  useEffect(() => {
    if (!isMobile) {
      setMenu(null);
    }
  }, [isMobile]);
  const { sessionId } = Route.useRouteContext();
  return (
    <SessionProvider sessionId={sessionId}>
      <TooltipProvider>
        <SidebarProvider
          className="h-dvh min-h-0 overflow-hidden"
          mobile={{ open: menu !== null, onOpenChange: changeOpen }}
          open
        >
          {isMobile && menu === "app" ? <AppSidebar /> : <SettingsSidebar />}
          <SidebarInset className="min-h-0 min-w-0">
            <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4 md:hidden">
              <SidebarTrigger
                aria-expanded={menu === "settings"}
                aria-haspopup="dialog"
                className="size-8 rounded-lg"
              />
              <span className="text-sm font-semibold">
                {t("layouts.sidebar.settings")}
              </span>
            </header>
            <Outlet />
            <MobileDock more={{ expanded: menu === "app", onClick: showApp }} />
          </SidebarInset>
        </SidebarProvider>
      </TooltipProvider>
    </SessionProvider>
  );
}
export const Route = createFileRoute("/settings")({
  beforeLoad: requireSession,
  component: SettingsLayout,
});
