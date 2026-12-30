import { createFileRoute } from "@tanstack/react-router";
import type { ChangeEvent } from "react";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { SettingsChoice } from "@/components/commons/settings/settings-choice";
import { SettingsDetailHeader } from "@/components/commons/settings/settings-detail-header";
import { SettingsSection } from "@/components/commons/settings/settings-group";
import { Input } from "@/components/ui/input";
import { useSettings } from "@/hooks/use-settings";
import { currencyOptions, filterCurrencyOptions } from "@/lib/localization";

function CurrencySettingsPage() {
  const { t, i18n } = useTranslation();
  const { settings, isLoading, hasError, updateSettings } = useSettings();
  const [query, setQuery] = useState("");
  const options = useMemo(
    () => currencyOptions(i18n.language),
    [i18n.language]
  );
  const title = t("pages.settings.localization.currency");
  const placeholder = t("pages.settings.localization.searchCurrency");
  const matches = filterCurrencyOptions(options, query);
  const handleSearch = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setQuery(event.currentTarget.value);
  }, []);
  const handleSelect = useCallback(
    (value: string) => {
      updateSettings({ currency: value });
    },
    [updateSettings]
  );
  return (
    <div className="-mt-6">
      <SettingsDetailHeader
        backLabel={t("layouts.settingsSidebar.language")}
        title={title}
        to="/settings/language"
      >
        <div className="pb-2">
          <Input
            aria-label={placeholder}
            onChange={handleSearch}
            placeholder={placeholder}
            type="search"
            value={query}
          />
        </div>
      </SettingsDetailHeader>
      <SettingsSection>
        {hasError ? (
          <p className="text-destructive text-sm" role="alert">
            {t("pages.settings.localization.saveError")}
          </p>
        ) : null}
        {matches.length === 0 ? (
          <p
            className="text-muted-foreground py-6 text-center text-sm"
            role="status"
          >
            {t("pages.settings.localization.empty")}
          </p>
        ) : (
          <SettingsChoice.Group
            onSelect={handleSelect}
            value={settings?.currency}
          >
            {matches.map(({ label, value }) => (
              <SettingsChoice.Option
                className="hover:bg-muted scroll-mt-36"
                disabled={isLoading}
                key={value}
                value={value}
              >
                <span className="text-sm font-medium">{label}</span>
              </SettingsChoice.Option>
            ))}
          </SettingsChoice.Group>
        )}
      </SettingsSection>
    </div>
  );
}

export const Route = createFileRoute("/settings/language_/currency")({
  component: CurrencySettingsPage,
});
