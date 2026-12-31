import { createFileRoute, Outlet } from "@tanstack/react-router";
import { requireSession, SessionProvider } from "@/components/auth/session";
import { AppSidebar } from "@/components/commons/layouts/app-sidebar";
import { MobileDock } from "@/components/commons/layouts/mobile-dock";
import { SiteHeader } from "@/components/commons/layouts/site-header";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";

function ProtectedLayout() {
  const { sessionId } = Route.useRouteContext();
  return (
    <SessionProvider sessionId={sessionId}>
      <TooltipProvider>
        <SidebarProvider className="h-dvh min-h-0 overflow-hidden [--sidebar-width-icon:3rem]!">
          <AppSidebar />
          <SidebarInset className="min-h-0 min-w-0">
            <SiteHeader />
            <ScrollArea className="min-h-0 flex-1">
              <div className="px-4 py-2 md:px-6">
                <Outlet />
              </div>
            </ScrollArea>
            <MobileDock />
          </SidebarInset>
        </SidebarProvider>
      </TooltipProvider>
    </SessionProvider>
  );
}

export const Route = createFileRoute("/app")({
  beforeLoad: requireSession,
  component: ProtectedLayout,
});
