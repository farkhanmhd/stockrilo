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
  const inventory = useMatch({ from: "/app/inventory", shouldThrow: false });
  const categories = useMatch({ from: "/app/categories", shouldThrow: false });
  const modifiers = useMatch({ from: "/app/modifiers/", shouldThrow: false });
  const newGroup = useMatch({ from: "/app/modifiers/new", shouldThrow: false });
  const products = useMatch({ from: "/app/products/", shouldThrow: false });
  const editProduct = useMatch({
    from: "/app/products/$productId",
    shouldThrow: false,
  });
  const createProduct = useMatch({
    from: "/app/products/new",
    shouldThrow: false,
  });
  const section = useMatch({
    from: "/app/$section",
    shouldThrow: false,
    select: (match) => match.loaderData,
  });
  const titleKey =
    section ??
    (
      [
        [profile, "layouts.sidebar.profile"],
        [users, "layouts.sidebar.users"],
        [inventory, "layouts.sidebar.inventory"],
        [categories, "layouts.sidebar.categories"],
        [newGroup, "pages.modifiers.form.title"],
        [modifiers, "layouts.sidebar.modifiers"],
        [products, "layouts.sidebar.products"],
        [createProduct, "pages.products.add"],
        [editProduct, "pages.products.edit"],
      ] as const
    ).find(([match]) => match)?.[1] ??
    "layouts.sidebar.dashboard";
  const Title =
    products ||
    createProduct ||
    editProduct ||
    inventory ||
    categories ||
    modifiers ||
    newGroup
      ? "h1"
      : "span";
  return (
    <header className="flex shrink-0 items-center justify-between px-3 py-2 md:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <SidebarTrigger className="md:hidden [@media(max-width:600px)]:hidden" />
        <Title className="truncate">{t(titleKey)}</Title>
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
