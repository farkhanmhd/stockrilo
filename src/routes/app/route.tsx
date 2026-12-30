import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppSidebar } from "@/components/commons/layouts/app-sidebar";
import { SiteHeader } from "@/components/commons/layouts/site-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";

function ProtectedLayout() {
  return (
    <TooltipProvider>
      <SidebarProvider className="[--sidebar-width-icon:3rem]! [--sidebar-width:14rem]!">
        <AppSidebar />
        <SidebarInset className="min-w-0">
          <SiteHeader />
          <Outlet />
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}

export const Route = createFileRoute("/app")({ component: ProtectedLayout });
