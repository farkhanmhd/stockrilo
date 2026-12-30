import { createFileRoute } from "@tanstack/react-router";
import type { ChangeEvent } from "react";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { SettingsDropdown } from "@/components/commons/settings/settings-dropdown";
import {
  SettingsGroup,
  SettingsRow,
  SettingsRowInput,
  SettingsRowLabel,
  SettingsRowValue,
} from "@/components/commons/settings/settings-group";
import { Switch } from "@/components/ui/switch";
import { useSettings } from "@/hooks/use-settings";

function TaxSettingsPage() {
  const { t } = useTranslation();
  const { settings, updateSettings, hasError } = useSettings();
  const { taxName = "", taxRate = "" } = settings ?? {};
  const [name, setName] = useState<string | undefined>(undefined);
  const [rate, setRate] = useState<string | undefined>(undefined);
  const changeEnabled = useCallback(
    (taxEnabled: boolean) => {
      updateSettings({ taxEnabled });
    },
    [updateSettings]
  );
  const changeName = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const { value } = event.target;
      setName(value);
      updateSettings({ taxName: value.trim() || "VAT" });
    },
    [updateSettings]
  );
  const changeRate = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const { value } = event.target;
      setRate(value);
      const number = Number(value.replace(",", "."));
      updateSettings({
        taxRate:
          Number.isFinite(number) && number >= 0 ? Math.min(100, number) : 11,
      });
    },
    [updateSettings]
  );
  const finishName = useCallback(() => {
    setName(undefined);
  }, []);
  const finishRate = useCallback(() => {
    setRate(undefined);
  }, []);
  const mode = settings?.taxInclusive ? "inclusive" : "exclusive";
  const modes = [
    { value: "inclusive", label: t("pages.settings.tax.inclusive") },
    { value: "exclusive", label: t("pages.settings.tax.exclusive") },
  ];
  const changeMode = useCallback(
    (value: string) => {
      updateSettings({ taxInclusive: value === "inclusive" });
    },
    [updateSettings]
  );

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">
        {t("layouts.settingsSidebar.tax")}
      </h1>
      <SettingsGroup>
        <SettingsRow>
          <SettingsRowLabel htmlFor="tax-enabled">
            {t("pages.settings.tax.enable")}
          </SettingsRowLabel>
          <Switch
            checked={settings?.taxEnabled ?? false}
            disabled={!settings}
            id="tax-enabled"
            onCheckedChange={changeEnabled}
          />
        </SettingsRow>
        <SettingsRow>
          <SettingsRowLabel htmlFor="tax-name">
            {t("pages.settings.tax.name")}
          </SettingsRowLabel>
          <SettingsRowValue>
            <SettingsRowInput
              className="disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!settings?.taxEnabled}
              id="tax-name"
              onBlur={finishName}
              onChange={changeName}
              placeholder={t("pages.settings.tax.placeholder")}
              value={name ?? taxName}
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
              disabled={!settings?.taxEnabled}
              id="tax-rate"
              inputMode="decimal"
              onBlur={finishRate}
              onChange={changeRate}
              placeholder="11"
              value={rate ?? taxRate}
            />
          </SettingsRowValue>
        </SettingsRow>
        <SettingsDropdown
          disabled={!settings?.taxEnabled}
          id="tax-mode"
          label={t("pages.settings.tax.mode")}
          onValueChange={changeMode}
          options={modes}
          value={settings ? mode : undefined}
        />
      </SettingsGroup>
      {hasError ? (
        <p className="text-destructive text-sm" role="alert">
          {t("pages.settings.tax.saveError")}
        </p>
      ) : null}
    </div>
  );
}
export const Route = createFileRoute("/settings/tax")({
  component: TaxSettingsPage,
});
