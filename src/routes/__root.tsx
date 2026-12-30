import { createRootRoute, Outlet } from "@tanstack/react-router";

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
  if (!storageAvailable) {
    return <Outlet />;
  }

  return (
    <ThemeProvider storageKey="stockrilo-theme">
      <Outlet />
    </ThemeProvider>
  );
};

export const Route = createRootRoute({
  component: RootLayout,
});
