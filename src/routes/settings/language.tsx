import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { LanguageDropdown } from "@/components/commons/settings/language-dropdown";
import {
  SettingsGroup,
  SettingsLinkRow,
  SettingsRow,
  SettingsRowLabel,
  SettingsRowValue,
  SettingsSection,
  SettingsSectionTitle,
} from "@/components/commons/settings/settings-group";
import { Skeleton } from "@/components/ui/skeleton";
import { useSettings } from "@/hooks/use-settings";
import { currencyLabel } from "@/lib/localization";

function LocalizationSettingsPage() {
  const { t, i18n } = useTranslation();
  const { settings } = useSettings();
  const currency =
    settings &&
    currencyLabel(
      settings.currency,
      new Intl.DisplayNames(i18n.language, { type: "currency" })
    );
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">
        {t("layouts.settingsSidebar.language")}
      </h1>
      <SettingsSection>
        <SettingsSectionTitle>
          {t("pages.settings.localization.region")}
        </SettingsSectionTitle>
        <SettingsGroup>
          <SettingsRow>
            <SettingsRowLabel htmlFor="settings-language">
              {t("pages.settings.localization.language")}
            </SettingsRowLabel>
            <SettingsRowValue>
              <LanguageDropdown />
            </SettingsRowValue>
          </SettingsRow>
          <SettingsLinkRow
            label={t("pages.settings.localization.currency")}
            to="/settings/language/currency"
          >
            {currency ?? <Skeleton className="h-5 w-24" />}
          </SettingsLinkRow>
        </SettingsGroup>
      </SettingsSection>
    </div>
  );
}
export const Route = createFileRoute("/settings/language")({
  component: LocalizationSettingsPage,
});
