import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { saveLanguage } from "@/i18n/language-preference";

export function useLanguage() {
  const { i18n } = useTranslation();
  const changeLanguage = useCallback(
    async (next: string) => {
      await i18n.changeLanguage(next);
      saveLanguage(next);
    },
    [i18n]
  );

  return { language: i18n.language, changeLanguage };
}
