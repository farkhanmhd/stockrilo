import {
  Logout05Icon,
  Settings01Icon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenuButton, useSidebar } from "@/components/ui/sidebar";
import { profileItem } from "@/lib/app-navigation";

export function SidebarProfileMenu() {
  const { t } = useTranslation();
  const { setOpenMobile } = useSidebar();
  const [logoutOpen, setLogoutOpen] = useState(false);

  const closeMobile = useCallback(() => {
    setOpenMobile(false);
  }, [setOpenMobile]);

  const openLogoutDialog = useCallback(() => {
    setLogoutOpen(true);
  }, []);

  const closeLogoutDialog = useCallback(() => {
    setLogoutOpen(false);
  }, []);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <SidebarMenuButton
              aria-label={t(profileItem.labelKey)}
              className="aria-[current=page]:bg-sidebar-accent h-10 gap-2.5 rounded-lg px-2 font-medium group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0!"
              size="sm"
              tooltip={t(profileItem.labelKey)}
            />
          }
        >
          <Avatar className="size-6">
            <AvatarFallback>
              <HugeiconsIcon
                aria-hidden="true"
                className="size-3.5"
                icon={UserIcon}
              />
            </AvatarFallback>
          </Avatar>
          <span className="group-data-[collapsible=icon]:hidden">
            {t(profileItem.labelKey)}
          </span>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" sideOffset={8}>
          <DropdownMenuItem
            onClick={closeMobile}
            render={
              <Link params={{ section: profileItem.slug }} to="/app/$section" />
            }
          >
            <HugeiconsIcon aria-hidden="true" icon={UserIcon} />
            {t("layouts.sidebar.profile")}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={closeMobile}
            render={<Link to="/settings" />}
          >
            <HugeiconsIcon aria-hidden="true" icon={Settings01Icon} />
            {t("layouts.sidebar.settings")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={openLogoutDialog}>
            <HugeiconsIcon aria-hidden="true" icon={Logout05Icon} />
            {t("layouts.sidebar.logout")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog onOpenChange={setLogoutOpen} open={logoutOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("layouts.sidebar.logoutTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("layouts.sidebar.logoutDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={closeLogoutDialog}
              variant="destructive"
            >
              {t("layouts.sidebar.logout")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
