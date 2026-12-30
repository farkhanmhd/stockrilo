import path from "node:path";

import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

import en from "./src/i18n/locales/en.json" with { type: "json" };

function escapeMeta(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;");
}

export default defineConfig(({ command }) => ({
  plugins: [
    {
      name: "stockrilo-default-language",
      transformIndexHtml: {
        order: "pre",
        handler(html) {
          return html
            .replace("%APP_TITLE%", escapeMeta(en.metadata.app.title))
            .replace(
              "%APP_DESCRIPTION%",
              escapeMeta(en.metadata.app.description)
            );
        },
      },
    },
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
      codeSplittingOptions: {
        splitBehavior: ({ routeId }) =>
          command === "serve" && routeId === "/settings/language"
            ? []
            : undefined,
      },
    }),
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
}));
