import { createContext, use } from "react";
import type en from "@/i18n/locales/en.json";

export type ActionMessage = keyof typeof en.components.actionFeedback;

export type FeedbackKind = "success" | "warning" | "error" | "info";

export const ActionFeedbackContext = createContext<
  (message: ActionMessage, kind?: FeedbackKind) => void
>(() => undefined);

export function useActionFeedback() {
  return use(ActionFeedbackContext);
}
