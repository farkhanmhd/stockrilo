import {
  LockedIcon,
  ShoppingCart02FreeIcons,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useMatch } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeToggle } from "../themes/theme-provider";

export function SiteHeader() {
  const { t } = useTranslation();
  const profile = useMatch({ from: "/app/profile", shouldThrow: false });
  const users = useMatch({ from: "/app/users", shouldThrow: false });
  const categories = useMatch({ from: "/app/categories", shouldThrow: false });
  const products = useMatch({ from: "/app/products", shouldThrow: false });
  const createProduct = useMatch({
    from: "/app/products_/new",
    shouldThrow: false,
  });
  const fallback = profile
    ? "layouts.sidebar.profile"
    : "layouts.sidebar.dashboard";
  const catalogTitle = categories ? "layouts.sidebar.categories" : fallback;
  const sectionTitle =
    products || createProduct ? "layouts.sidebar.products" : catalogTitle;
  const titleKey =
    useMatch({
      from: "/app/$section",
      shouldThrow: false,
      select: (match) => match.loaderData,
    }) ?? (users ? "layouts.sidebar.users" : sectionTitle);
  return (
    <header className="flex shrink-0 items-center justify-between px-3 py-2 md:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <SidebarTrigger className="md:hidden [@media(max-width:600px)]:hidden" />
        <span className="truncate">{t(titleKey)}</span>
      </div>
      <div className="flex items-center gap-1">
        <ThemeToggle />
        <Button
          aria-label={t("layouts.siteHeader.cart")}
          className="rounded-[12px]"
          size="icon-lg"
          variant="ghost"
        >
          <HugeiconsIcon
            className="size-4.5"
            icon={ShoppingCart02FreeIcons}
            strokeWidth={2}
          />
        </Button>
        <Button
          aria-label={t("layouts.siteHeader.lock")}
          className="rounded-[12px]"
          size="icon-lg"
          variant="ghost"
        >
          <HugeiconsIcon
            className="size-4.5"
            icon={LockedIcon}
            strokeWidth={2}
          />
        </Button>
      </div>
    </header>
  );
}
