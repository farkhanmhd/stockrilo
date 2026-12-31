import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/use-language";

export function LanguageSwitcher() {
  const { t } = useTranslation();
  const { language, changeLanguage } = useLanguage();
  const next = language === "id" ? "en" : "id";
  const switchLanguage = useCallback(
    () => changeLanguage(next),
    [changeLanguage, next]
  );

  return (
    <Button
      onClick={switchLanguage}
      size="icon-lg"
      title={t("components.languageSwitcher.switchLanguage")}
      type="button"
      variant="ghost"
    >
      {next.toUpperCase()}
      <span className="sr-only">
        {" "}
        {t("components.languageSwitcher.switchLanguage")}
      </span>
    </Button>
  );
}
