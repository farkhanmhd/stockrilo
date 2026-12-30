import { createFileRoute } from "@tanstack/react-router";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { SettingsChoice } from "@/components/commons/settings/settings-choice";
import {
  SettingsSection,
  SettingsSectionTitle,
} from "@/components/commons/settings/settings-group";
import { SettingsPage } from "@/components/commons/settings/settings-page";
import { useTheme } from "@/components/commons/themes/theme-provider";

function AppearanceSettingsPage() {
  const { t } = useTranslation();

  const { theme, setTheme } = useTheme();
  const options = [
    { value: "light", label: t("pages.settings.appearance.light") },
    { value: "dark", label: t("pages.settings.appearance.dark") },
    { value: "system", label: t("pages.settings.appearance.system") },
  ];
  const changeTheme = useCallback(
    (value: string) => {
      if (value === "dark" || value === "light" || value === "system") {
        setTheme(value);
      }
    },
    [setTheme]
  );
  return (
    <SettingsPage>
      <h1 className="text-xl font-semibold">
        {t("layouts.settingsSidebar.appearance")}
      </h1>
      <SettingsSection>
        <SettingsSectionTitle>
          {t("pages.settings.appearance.theme")}
        </SettingsSectionTitle>
        <SettingsChoice.Group onSelect={changeTheme} value={theme}>
          {options.map(({ value, label }) => (
            <SettingsChoice.Option
              className="hover:bg-accent/50 transition-colors"
              key={value}
              value={value}
            >
              <span className="text-sm font-medium">{label}</span>
            </SettingsChoice.Option>
          ))}
        </SettingsChoice.Group>
      </SettingsSection>
    </SettingsPage>
  );
}

export const Route = createFileRoute("/settings/appearance")({
  component: AppearanceSettingsPage,
});
