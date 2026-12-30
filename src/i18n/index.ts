import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { languageKey, resources } from "./catalogs";

function readLanguage() {
  try {
    return localStorage.getItem(languageKey) === "id" ? "id" : "en";
  } catch {
    return "en";
  }
}

i18n.on("languageChanged", (language) => {
  document.documentElement.lang = language;
  document.title = i18n.t("metadata.app.title");
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute("content", i18n.t("metadata.app.description"));
});

await i18n.use(initReactI18next).init({
  resources,
  lng: readLanguage(),
  fallbackLng: "en",
  supportedLngs: ["en", "id"],
  interpolation: { escapeValue: false },
});

window.addEventListener("pageshow", () => {
  const language = readLanguage();
  if (language !== i18n.language) {
    i18n.changeLanguage(language);
  }
});
