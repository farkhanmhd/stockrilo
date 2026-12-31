import { createRootRoute, Outlet, useLocation } from "@tanstack/react-router";

import { ActionFeedbackProvider } from "@/components/commons/action-feedback";
import { ThemeProvider } from "@/components/commons/themes/theme-provider";

const isStorageAvailable = () => {
  try {
    localStorage.setItem("stockrilo-demo-reset-1", "1");

    return true;
  } catch {
    return false;
  }
};

const storageAvailable = isStorageAvailable();

const RootLayout = () => {
  const settings = useLocation({
    select: (location) => location.pathname.startsWith("/settings"),
  });
  const content = settings ? (
    <Outlet />
  ) : (
    <ActionFeedbackProvider>
      <Outlet />
    </ActionFeedbackProvider>
  );
  if (!storageAvailable) {
    return content;
  }

  return <ThemeProvider storageKey="stockrilo-theme">{content}</ThemeProvider>;
};

export const Route = createRootRoute({
  component: RootLayout,
});
