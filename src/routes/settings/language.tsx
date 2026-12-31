import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { LanguageDropdown } from "@/components/commons/settings/language-dropdown";
import {
  SettingsGroup,
  SettingsLinkRow,
  SettingsSection,
  SettingsSectionTitle,
} from "@/components/commons/settings/settings-group";
import { SettingsPage } from "@/components/commons/settings/settings-page";
import { Skeleton } from "@/components/ui/skeleton";
import { currencyLabel } from "@/lib/localization";
import { useSettings } from "@/modules/settings/hooks/use-settings";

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
    <SettingsPage>
      <h1 className="text-xl font-semibold">
        {t("layouts.settingsSidebar.language")}
      </h1>
      <SettingsSection>
        <SettingsSectionTitle>
          {t("pages.settings.localization.region")}
        </SettingsSectionTitle>
        <SettingsGroup>
          <LanguageDropdown />
          <SettingsLinkRow
            label={t("pages.settings.localization.currency")}
            to="/settings/language/currency"
          >
            {currency ?? <Skeleton className="h-5 w-24" />}
          </SettingsLinkRow>
        </SettingsGroup>
      </SettingsSection>
    </SettingsPage>
  );
}
export const Route = createFileRoute("/settings/language")({
  component: LocalizationSettingsPage,
});
