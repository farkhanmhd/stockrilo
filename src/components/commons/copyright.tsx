import { useTranslation } from "react-i18next";

export function Copyright() {
  const { t } = useTranslation();
  return (
    <p className="text-muted-foreground text-center text-sm text-balance">
      {t("common.copyright", {
        year: new Date().getFullYear(),
        brand: t("common.brand"),
      })}
    </p>
  );
}
