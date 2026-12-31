import {
  Logout05Icon,
  Settings01Icon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { useCallback, useState } from "react";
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

const whitespace = /\s+/u;

function profileInitials(name: string) {
  const [first = "", second] = name.trim().split(whitespace, 2);
  const letters = second
    ? [Array.from(first)[0], Array.from(second)[0]]
    : Array.from(first).slice(0, 2);
  return letters.join("").toLocaleUpperCase();
}

export function SidebarProfileMenu() {
  const { t } = useTranslation();
  const name = useSessionName();
  const label = name ?? t("layouts.sidebar.profile");
  const { setOpenMobile } = useSidebar();
  const [logoutOpen, setLogoutOpen] = useState(false);

  const closeMobile = useCallback(() => {
    setOpenMobile(false);
  }, [setOpenMobile]);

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

  return (
    <>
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
                profileInitials(label)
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
        <DropdownMenuContent
          className="*:font-normal"
          side="top"
          sideOffset={8}
        >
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
    </>
  );
}
