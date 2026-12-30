import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

function Dashboard() {
  const { t } = useTranslation();
  return (
    <h1 className="text-xl font-semibold">{t("layouts.sidebar.dashboard")}</h1>
  );
}

export const Route = createFileRoute("/app/")({ component: Dashboard });
