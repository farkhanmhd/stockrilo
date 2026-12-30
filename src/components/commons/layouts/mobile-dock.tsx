import { Menu01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useSidebar } from "@/components/ui/sidebar";
import { mobileDestinations } from "@/lib/app-navigation";

const itemClass =
  "flex min-h-14 min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 text-[11px] font-medium wrap-anywhere focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-[current=page]:text-primary";

export function MobileDock({
  more,
}: {
  more?: { expanded: boolean; onClick: () => void };
}) {
  const { t } = useTranslation();
  const { openMobile, toggleSidebar } = useSidebar();
  return (
    <nav
      aria-label={t("layouts.sidebar.main")}
      className="bg-background text-muted-foreground hidden shrink-0 grid-cols-5 border-t pb-[env(safe-area-inset-bottom,0px)] [@media(max-width:600px)]:grid"
    >
      {mobileDestinations.map(({ slug, icon, labelKey }) => {
        const content = (
          <>
            <HugeiconsIcon
              aria-hidden="true"
              icon={icon}
              size={20}
              strokeWidth={1.8}
            />
            <span>{t(labelKey)}</span>
          </>
        );
        return slug ? (
          <Link
            className={itemClass}
            key={slug}
            params={{ section: slug }}
            to="/app/$section"
          >
            {content}
          </Link>
        ) : (
          <Link
            activeOptions={{ exact: true }}
            className={itemClass}
            key={slug}
            to="/app"
          >
            {content}
          </Link>
        );
      })}
      <button
        aria-expanded={more?.expanded ?? openMobile}
        aria-haspopup="dialog"
        className={itemClass}
        onClick={more?.onClick ?? toggleSidebar}
        type="button"
      >
        <HugeiconsIcon
          aria-hidden="true"
          icon={Menu01Icon}
          size={20}
          strokeWidth={1.8}
        />
        <span>{t("common.more")}</span>
      </button>
    </nav>
  );
}
