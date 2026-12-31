import { languageKey } from "@/i18n/catalogs";

export function saveLanguage(language: string) {
  try {
    localStorage.setItem(languageKey, language);
  } catch {
    // Keep the active language in memory when storage is blocked.
  }
}
