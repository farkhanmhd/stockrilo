import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { SidebarProfileMenu } from "@/components/commons/layouts/sidebar-profile-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { navigationGroups } from "@/lib/app-navigation";
import { cn } from "@/lib/utils";

function sidebarLink(slug: string) {
  if (!slug) {
    return <Link activeOptions={{ exact: true }} to="/app" />;
  }
  if (slug === "products") {
    return <Link to="/app/products" />;
  }
  if (slug === "inventory") {
    return <Link to="/app/inventory" />;
  }
  if (slug === "categories") {
    return <Link to="/app/categories" />;
  }
  if (slug === "modifiers") {
    return <Link to="/app/modifiers" />;
  }
  if (slug === "users") {
    return <Link to="/app/users" />;
  }
  return <Link params={{ section: slug }} to="/app/$section" />;
}

export function AppSidebar() {
  const { t } = useTranslation();
  const { isMobile, open, setOpenMobile } = useSidebar();
  const closeMobile = useCallback(() => setOpenMobile(false), [setOpenMobile]);

  return (
    <Sidebar
      className="group-data-[collapsible=icon]:border-none"
      collapsible="icon"
    >
      <SidebarHeader className="group/header relative h-12 shrink-0 flex-row items-center justify-between group-data-[collapsible=icon]:justify-center">
        <span className="flex items-center gap-2 pl-1.5 text-sm font-semibold transition-opacity duration-200 group-data-[collapsible=icon]:pl-0 group-data-[collapsible=icon]:group-hover/header:opacity-0">
          <span
            aria-hidden="true"
            className={cn(
              "bg-primary text-primary-foreground grid size-8 place-items-center rounded-lg text-xs",
              {
                hidden: open,
              }
            )}
          >
            {t("common.brand").charAt(0)}
          </span>

          <span className="group-data-[collapsible=icon]:hidden">
            {t("common.brand")}
          </span>
        </span>

        <SidebarTrigger
          aria-expanded={isMobile || open}
          className="size-8 rounded-lg transition-opacity duration-200 group-data-[collapsible=icon]:pointer-events-none group-data-[collapsible=icon]:absolute group-data-[collapsible=icon]:left-1/2 group-data-[collapsible=icon]:-translate-x-1/2 group-data-[collapsible=icon]:opacity-0 group-data-[collapsible=icon]:group-hover/header:pointer-events-auto group-data-[collapsible=icon]:group-hover/header:opacity-100 aria-expanded:bg-transparent"
        />
      </SidebarHeader>
      <ScrollArea className="min-h-0 flex-1">
        <SidebarContent className="gap-1 px-2 pt-0.5 group-data-[collapsible=icon]:overflow-y-auto">
          <nav
            aria-label={t("layouts.sidebar.main")}
            className="flex flex-col gap-1"
          >
            {navigationGroups.map((group) => (
              <SidebarGroup className="gap-0.5 p-0" key={group.labelKey}>
                <SidebarGroupLabel className="h-7 px-2 pt-1 text-[11px] group-data-[collapsible=icon]:hidden">
                  {t(group.labelKey)}
                </SidebarGroupLabel>
                <SidebarMenu className="gap-0.5">
                  {group.items.map(({ icon, labelKey, slug }) => (
                    <SidebarMenuItem key={slug}>
                      <SidebarMenuButton
                        aria-label={t(labelKey)}
                        className="aria-[current=page]:bg-sidebar-accent gap-2.5 rounded-lg group-data-[collapsible=icon]:justify-center"
                        onClick={closeMobile}
                        render={sidebarLink(slug)}
                        tooltip={t(labelKey)}
                      >
                        <HugeiconsIcon
                          aria-hidden="true"
                          icon={icon}
                          strokeWidth={1.8}
                        />
                        <span className="group-data-[collapsible=icon]:hidden">
                          {t(labelKey)}
                        </span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroup>
            ))}
          </nav>
        </SidebarContent>
      </ScrollArea>
      <SidebarFooter className="mt-auto shrink-0 justify-center p-2">
        <SidebarProfileMenu />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
