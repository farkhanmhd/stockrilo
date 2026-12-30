import { useTranslation } from "react-i18next";
import { useLanguage } from "@/hooks/use-language";
import { resources } from "@/i18n/catalogs";
import { SettingsDropdown } from "./settings-dropdown";

const languages = Object.keys(resources).map((code) => ({
  code,
  name: new Intl.DisplayNames(code, { type: "language" }).of(code) ?? code,
}));

export function LanguageDropdown() {
  const { t } = useTranslation();
  const { language, changeLanguage } = useLanguage();
  const selected = languages.find(({ code }) => code === language);
  return (
    <SettingsDropdown.Root
      id="settings-language"
      label={t("pages.settings.localization.language")}
      onValueChange={changeLanguage}
      value={language}
    >
      <SettingsDropdown.Trigger>{selected?.name}</SettingsDropdown.Trigger>
      <SettingsDropdown.Content>
        {languages.map(({ code, name }) => (
          <SettingsDropdown.Option key={code} lang={code} value={code}>
            {name}
          </SettingsDropdown.Option>
        ))}
      </SettingsDropdown.Content>
    </SettingsDropdown.Root>
  );
}
