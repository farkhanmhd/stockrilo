import { createRootRoute, Outlet, useLocation } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { ActionFeedbackProvider } from "@/components/commons/action-feedback";
import { ThemeProvider } from "@/components/commons/themes/theme-provider";

import { isStorageAvailable } from "@/lib/storage-available";

const storageAvailable = isStorageAvailable();

const RootLayout = () => {
  const { t } = useTranslation();
  const settings = useLocation({
    select: (location) => location.pathname.startsWith("/settings"),
  });
  const content = (
    <>
      <title>{t("common.brand")}</title>
      {settings ? (
        <Outlet />
      ) : (
        <ActionFeedbackProvider>
          <Outlet />
        </ActionFeedbackProvider>
      )}
    </>
  );
  if (!storageAvailable) {
    return content;
  }

  return <ThemeProvider storageKey="stockrilo-theme">{content}</ThemeProvider>;
};

export const Route = createRootRoute({
  component: RootLayout,
});
