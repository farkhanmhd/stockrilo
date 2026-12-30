import "i18next";
import type { resources } from "./catalogs";

declare module "i18next" {
  interface CustomTypeOptions {
    resources: typeof resources.en;
    strictKeyChecks: true;
  }
}
