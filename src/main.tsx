import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./i18n";
import "./index.css";

import { App } from "./app-root";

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

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>
);
