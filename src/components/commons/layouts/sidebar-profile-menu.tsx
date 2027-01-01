import {
  Logout05Icon,
  Settings01Icon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import type { PropsWithChildren } from "react";
import { createContext, use, useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLogout, useSessionName } from "@/components/auth/session";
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
import { Skeleton } from "@/components/ui/skeleton";
import { useActionFeedback } from "@/hooks/use-action-feedback";

import { initials } from "@/lib/initials";

function useLogoutState() {
  const [logoutOpen, setLogoutOpen] = useState(false);

  const logout = useLogout();
  const notify = useActionFeedback();
  const [failed, setFailed] = useState(false);
  const openLogoutDialog = useCallback(() => {
    setFailed(false);
    setLogoutOpen(true);
  }, []);

  const confirmLogout = useCallback(async () => {
    try {
      await logout();
      notify("signedOut");
    } catch {
      setFailed(true);
    }
  }, [logout, notify]);

  return {
    state: { logoutOpen, failed },
    actions: { setLogoutOpen, openLogoutDialog, confirmLogout },
  };
}

const LogoutDialogContext = createContext<ReturnType<
  typeof useLogoutState
> | null>(null);
function useLogoutDialog() {
  const value = use(LogoutDialogContext);
  if (!value) {
    throw new Error("Missing LogoutDialog provider");
  }
  return value;
}

function Root({ children }: PropsWithChildren) {
  const value = useLogoutState();
  return <LogoutDialogContext value={value}>{children}</LogoutDialogContext>;
}
function Menu() {
  const {
    actions: { openLogoutDialog },
  } = useLogoutDialog();
  const { t } = useTranslation();
  const name = useSessionName();
  const label = name ?? t("layouts.sidebar.profile");
  const { setOpenMobile } = useSidebar();
  const closeMobile = useCallback(() => {
    setOpenMobile(false);
  }, [setOpenMobile]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <SidebarMenuButton
            aria-label={label}
            className="aria-[current=page]:bg-sidebar-accent gap-2.5 rounded-lg px-2 font-normal group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0!"
            tooltip={label}
          />
        }
      >
        <Avatar aria-hidden="true">
          <AvatarFallback>
            {name === undefined ? (
              <Skeleton className="size-full rounded-full" />
            ) : (
              initials(label)
            )}
          </AvatarFallback>
        </Avatar>
        {name === undefined ? (
          <Skeleton className="h-4 w-24 group-data-[collapsible=icon]:hidden" />
        ) : (
          <span className="min-w-0 truncate group-data-[collapsible=icon]:hidden">
            {label}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="*:font-normal" side="top" sideOffset={8}>
        <DropdownMenuItem
          onClick={closeMobile}
          render={<Link to="/app/profile" />}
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
  );
}
function Confirmation() {
  const {
    state: { logoutOpen, failed },
    actions: { setLogoutOpen, confirmLogout },
  } = useLogoutDialog();
  const { t } = useTranslation();
  return (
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
        {failed ? (
          <p className="text-destructive text-sm" role="alert">
            {t("layouts.sidebar.logoutError")}
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction onClick={confirmLogout} variant="destructive">
            {t("layouts.sidebar.logout")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
const ProfileMenu = { Root, Menu, Confirmation };
export function SidebarProfileMenu() {
  return (
    <ProfileMenu.Root>
      <ProfileMenu.Menu />
      <ProfileMenu.Confirmation />
    </ProfileMenu.Root>
  );
}
