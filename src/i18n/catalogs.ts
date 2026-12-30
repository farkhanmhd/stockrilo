import en from "./locales/en.json" with { type: "json" };
import id from "./locales/id.json" with { type: "json" };

export const languageKey = "stockrilo-language-v1";
export const resources = {
  en: { translation: en },
  id: { translation: id },
} satisfies Record<"en" | "id", { translation: typeof en }>;
