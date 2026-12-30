import {
  LockedIcon,
  ShoppingCart02FreeIcons,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslation } from "react-i18next";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "../themes/theme-provider";

export function SiteHeader() {
  const { t } = useTranslation();
  return (
    <header className="flex items-center justify-between px-4 py-2 md:px-6">
      <span>{t("layouts.siteHeader.pageTitle")}</span>
      <div className="flex items-center gap-1">
        <LanguageSwitcher />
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
