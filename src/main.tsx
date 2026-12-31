import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import "./i18n";
import "./index.css";
import "./components/landing/landing.css";
import { landingLanguage } from "./i18n/landing-language";

// Discard pre-v3 sessions without importing them into IndexedDB.
try {
  localStorage.removeItem("stockrilo-session-v1");
} catch {
  // Legacy storage may be blocked. Only Dexie sessions are accepted.
}

const root = document.querySelector("#root");
if (!root) {
  throw new Error("Missing application root");
}

const language = landingLanguage(window.location.pathname);
if (language) {
  const { LandingEntry } = await import("./components/landing/landing-entry");
  const landing = (
    <StrictMode>
      <LandingEntry
        initialYear={
          Number(root.getAttribute("data-build-year")) ||
          new Date().getFullYear()
        }
      />
    </StrictMode>
  );
  if (root.getAttribute("data-prerendered") === language) {
    hydrateRoot(root, landing);
  } else {
    createRoot(root).render(landing);
  }
} else {
  // Some SPA hosts serve the landing document for deep links into the app.
  for (const tag of document.head.querySelectorAll(
    "[data-stockrilo-landing]"
  )) {
    tag.remove();
  }
  if (!document.head.querySelector('meta[name="robots"]')) {
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex";
    document.head.append(robots);
  }
  const { App } = await import("./app-root");
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
