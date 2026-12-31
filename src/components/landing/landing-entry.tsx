import { ActionFeedbackProvider } from "@/components/commons/action-feedback";
import { ThemeProvider } from "@/components/commons/themes/theme-provider";
import { LandingPage } from "./landing-page";

export function LandingEntry({ initialYear }: { initialYear: number }) {
  return (
    <ThemeProvider storageKey="stockrilo-theme">
      <ActionFeedbackProvider>
        <LandingPage initialYear={initialYear} />
      </ActionFeedbackProvider>
    </ThemeProvider>
  );
}
