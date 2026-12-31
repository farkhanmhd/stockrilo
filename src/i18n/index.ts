import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { languageKey, resources } from "./catalogs";
import { landingLanguage, landingPath } from "./landing-language";

import { saveLanguage } from "./language-preference";

function consumeSetupLanguage() {
  const url = new URL(window.location.href);
  if (url.pathname !== "/setup") {
    return;
  }
  const language = url.searchParams.get("lang");
  if (language !== "id" && language !== "en") {
    return;
  }
  saveLanguage(language);
  url.searchParams.delete("lang");
  window.history.replaceState(window.history.state, "", url);
}

function readLanguage() {
  const locale = landingLanguage(window.location.pathname);
  if (locale) {
    return locale;
  }
  try {
    return localStorage.getItem(languageKey) === "id" ? "id" : "en";
  } catch {
    return "en";
  }
}

i18n.on("languageChanged", (language) => {
  document.documentElement.lang = language;
});

consumeSetupLanguage();
await i18n.use(initReactI18next).init({
  resources,
  lng: readLanguage(),
  fallbackLng: "en",
  supportedLngs: ["en", "id"],
  interpolation: { escapeValue: false },
});

function syncLanguage() {
  const language = readLanguage();
  if (language !== i18n.language) {
    i18n.changeLanguage(language);
  }
}

window.addEventListener("pageshow", syncLanguage);
if (landingLanguage(window.location.pathname)) {
  window.addEventListener("popstate", syncLanguage);
  i18n.on("languageChanged", (language) => {
    const { pathname, search, hash } = window.location;
    const current = landingLanguage(pathname);
    if (current && current !== language) {
      window.history.replaceState(
        window.history.state,
        "",
        `${landingPath(language)}${search}${hash}`
      );
    }
  });
}
