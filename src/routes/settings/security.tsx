import { createFileRoute } from "@tanstack/react-router";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { SettingsDropdown } from "@/components/commons/settings/settings-dropdown";
import { SettingsGroup } from "@/components/commons/settings/settings-group";
import { SettingsPage } from "@/components/commons/settings/settings-page";
import { useSettings } from "@/modules/settings/hooks/use-settings";

const timeouts = [1, 2, 5, 10, 15, 30, 60, 0];

function SecuritySettingsPage() {
  const { t } = useTranslation();

  const { settings, updateSettings, hasError } = useSettings();
  const timeout = settings?.autoLockMinutes.toString();
  const options = timeouts.map((count) => {
    let label = t("pages.settings.security.minutes", { count });
    if (count === 0) {
      label = t("pages.settings.security.off");
    } else if (count === 1) {
      label = t("pages.settings.security.minute");
    }
    return { value: String(count), label };
  });
  const changeTimeout = useCallback(
    (value: string) => {
      updateSettings({ autoLockMinutes: Number(value) });
    },
    [updateSettings]
  );
  return (
    <SettingsPage>
      <h1 className="text-xl font-semibold">
        {t("layouts.settingsSidebar.security")}
      </h1>
      <div className="space-y-2">
        <SettingsGroup>
          <SettingsDropdown.Root
            id="settings-auto-lock"
            label={t("pages.settings.security.autoLock")}
            onValueChange={changeTimeout}
            value={timeout}
          >
            <SettingsDropdown.Trigger descriptionId="auto-lock-help">
              {options.find((option) => option.value === timeout)?.label}
            </SettingsDropdown.Trigger>
            <SettingsDropdown.Content>
              {options.map(({ value, label }) => (
                <SettingsDropdown.Option key={value} value={value}>
                  {label}
                </SettingsDropdown.Option>
              ))}
            </SettingsDropdown.Content>
          </SettingsDropdown.Root>
        </SettingsGroup>
        <p className="text-muted-foreground px-1 text-sm" id="auto-lock-help">
          {t("pages.settings.security.help")}
        </p>
      </div>
      {hasError ? (
        <p className="text-destructive text-sm" role="alert">
          {t("pages.settings.security.saveError")}
        </p>
      ) : null}
    </SettingsPage>
  );
}

export const Route = createFileRoute("/settings/security")({
  component: SecuritySettingsPage,
});
