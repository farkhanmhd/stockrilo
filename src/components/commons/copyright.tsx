import { useTranslation } from "react-i18next";

export function Copyright({
  year = new Date().getFullYear(),
}: {
  year?: number;
}) {
  const { t } = useTranslation();
  return (
    <p className="text-muted-foreground text-center text-sm text-balance">
      {t("common.copyright", {
        year,
        brand: t("common.brand"),
      })}
    </p>
  );
}
