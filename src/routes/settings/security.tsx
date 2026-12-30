import { createFileRoute } from "@tanstack/react-router";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { SettingsDropdown } from "@/components/commons/settings/settings-dropdown";
import { SettingsGroup } from "@/components/commons/settings/settings-group";
import { useSettings } from "@/hooks/use-settings";

const timeouts = [1, 2, 5, 10, 15, 30, 60, 0];

function SecuritySettingsPage() {
  const { t } = useTranslation();

  const { settings, updateSettings, hasError } = useSettings();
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
    <section className="space-y-6">
      <h1 className="text-xl font-semibold">
        {t("layouts.settingsSidebar.security")}
      </h1>
      <div className="space-y-2">
        <SettingsGroup>
          <SettingsDropdown
            descriptionId="auto-lock-help"
            id="settings-auto-lock"
            label={t("pages.settings.security.autoLock")}
            onValueChange={changeTimeout}
            options={options}
            value={settings?.autoLockMinutes.toString()}
          />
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
    </section>
  );
}

export const Route = createFileRoute("/settings/security")({
  component: SecuritySettingsPage,
});
