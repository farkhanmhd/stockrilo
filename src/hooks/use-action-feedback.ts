import { createContext, use } from "react";
import type en from "@/i18n/locales/en.json";

export type ActionMessage = keyof typeof en.components.actionFeedback;

export const ActionFeedbackContext = createContext<
  (message: ActionMessage) => void
>(() => undefined);

export function useActionFeedback() {
  return use(ActionFeedbackContext);
}
