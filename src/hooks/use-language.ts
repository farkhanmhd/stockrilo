import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { languageKey } from "@/i18n/catalogs";

export function useLanguage() {
  const { i18n } = useTranslation();
  const changeLanguage = useCallback(
    async (next: string) => {
      await i18n.changeLanguage(next);
      try {
        localStorage.setItem(languageKey, next);
      } catch {
        // Keep the selected language for this session when storage is blocked.
      }
    },
    [i18n]
  );

  return { language: i18n.language, changeLanguage };
}
