import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { SettingsDropdown } from "@/components/commons/settings/settings-dropdown";
import {
  SettingsGroup,
  SettingsRow,
  SettingsRowInput,
  SettingsRowLabel,
  SettingsRowValue,
} from "@/components/commons/settings/settings-group";
import { SettingsPage } from "@/components/commons/settings/settings-page";
import { Switch } from "@/components/ui/switch";
import { useSettings } from "@/modules/settings/hooks/use-settings";

function TaxSettingsPage() {
  const { t } = useTranslation();
  const {
    tax: { state, actions },
    hasError,
    isLoading,
  } = useSettings();
  const modes = [
    { value: "inclusive", label: t("pages.settings.tax.inclusive") },
    { value: "exclusive", label: t("pages.settings.tax.exclusive") },
  ];
  return (
    <SettingsPage>
      <h1 className="text-xl font-semibold">
        {t("layouts.settingsSidebar.tax")}
      </h1>
      <SettingsGroup>
        <SettingsRow>
          <SettingsRowLabel htmlFor="tax-enabled">
            {t("pages.settings.tax.enable")}
          </SettingsRowLabel>
          <Switch
            checked={state.enabled}
            disabled={isLoading}
            id="tax-enabled"
            onCheckedChange={actions.changeEnabled}
          />
        </SettingsRow>
        <SettingsRow>
          <SettingsRowLabel htmlFor="tax-name">
            {t("pages.settings.tax.name")}
          </SettingsRowLabel>
          <SettingsRowValue>
            <SettingsRowInput
              className="disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!state.enabled}
              id="tax-name"
              onBlur={actions.finishName}
              onChange={actions.changeName}
              placeholder={t("pages.settings.tax.placeholder")}
              value={state.name}
            />
          </SettingsRowValue>
        </SettingsRow>
        <SettingsRow>
          <SettingsRowLabel htmlFor="tax-rate">
            {t("pages.settings.tax.rate")}
          </SettingsRowLabel>
          <SettingsRowValue>
            <SettingsRowInput
              className="disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!state.enabled}
              id="tax-rate"
              inputMode="decimal"
              onBlur={actions.finishRate}
              onChange={actions.changeRate}
              placeholder="11"
              value={state.rate}
            />
          </SettingsRowValue>
        </SettingsRow>
        <SettingsDropdown.Root
          id="tax-mode"
          label={t("pages.settings.tax.mode")}
          onValueChange={actions.changeMode}
          value={state.mode}
        >
          <SettingsDropdown.Trigger disabled={!state.enabled}>
            {modes.find((option) => option.value === state.mode)?.label}
          </SettingsDropdown.Trigger>
          <SettingsDropdown.Content>
            {modes.map(({ value, label }) => (
              <SettingsDropdown.Option key={value} value={value}>
                {label}
              </SettingsDropdown.Option>
            ))}
          </SettingsDropdown.Content>
        </SettingsDropdown.Root>
      </SettingsGroup>
      {hasError ? (
        <p className="text-destructive text-sm" role="alert">
          {t("pages.settings.tax.saveError")}
        </p>
      ) : null}
    </SettingsPage>
  );
}
export const Route = createFileRoute("/settings/tax")({
  component: TaxSettingsPage,
});
