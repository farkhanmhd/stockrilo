import {
  ArrowLeft02Icon,
  Globe02Icon,
  PaintBoardIcon,
  PercentIcon,
  Settings01Icon,
  Shield01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

const settingsNavItems = [
  {
    exact: true,
    icon: Settings01Icon,
    labelKey: "layouts.settingsSidebar.general",
    to: "/settings",
  },
  {
    exact: false,
    icon: Globe02Icon,
    labelKey: "layouts.settingsSidebar.language",
    to: "/settings/language",
  },
  {
    exact: false,
    icon: PercentIcon,
    labelKey: "layouts.settingsSidebar.tax",
    to: "/settings/tax",
  },
  {
    exact: false,
    icon: PaintBoardIcon,
    labelKey: "layouts.settingsSidebar.appearance",
    to: "/settings/appearance",
  },
  {
    exact: false,
    icon: Shield01Icon,
    labelKey: "layouts.settingsSidebar.security",
    to: "/settings/security",
  },
] as const;

export function SettingsSidebar() {
  const { t } = useTranslation();
  const { setOpenMobile } = useSidebar();
  const closeMobile = useCallback(() => {
    setOpenMobile(false);
  }, [setOpenMobile]);

  return (
    <Sidebar>
      <SidebarHeader className="h-12 shrink-0 justify-center px-2">
        <SidebarMenuButton
          className="gap-2 rounded-lg font-medium"
          onClick={closeMobile}
          render={<Link to="/app" />}
          size="sm"
        >
          <HugeiconsIcon
            aria-hidden="true"
            icon={ArrowLeft02Icon}
            strokeWidth={1.8}
          />
          <span>{t("layouts.settingsSidebar.backToApp")}</span>
        </SidebarMenuButton>
      </SidebarHeader>
      <ScrollArea className="min-h-0 flex-1">
        <SidebarContent className="gap-1 px-2 pt-1">
          <nav aria-label={t("layouts.settingsSidebar.navigation")}>
            <SidebarGroup className="p-0">
              <SidebarMenu className="gap-0.5">
                {settingsNavItems.map(({ exact, icon, labelKey, to }) => (
                  <SidebarMenuItem key={to}>
                    <SidebarMenuButton
                      aria-label={t(labelKey)}
                      className="aria-[current=page]:bg-sidebar-accent gap-2.5 rounded-lg"
                      onClick={closeMobile}
                      render={
                        <Link
                          activeOptions={exact ? { exact: true } : undefined}
                          to={to}
                        />
                      }
                      size="sm"
                    >
                      <HugeiconsIcon
                        aria-hidden="true"
                        icon={icon}
                        strokeWidth={1.8}
                      />
                      <span>{t(labelKey)}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroup>
          </nav>
        </SidebarContent>
      </ScrollArea>
    </Sidebar>
  );
}
