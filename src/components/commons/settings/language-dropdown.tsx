import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLanguage } from "@/hooks/use-language";
import { resources } from "@/i18n/catalogs";

const languages = Object.keys(resources).map((code) => ({
  code,
  name: new Intl.DisplayNames(code, { type: "language" }).of(code) ?? code,
}));

export function LanguageDropdown() {
  const { t } = useTranslation();
  const { language, changeLanguage } = useLanguage();
  const selected = languages.find(({ code }) => code === language);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        id="settings-language"
        render={<Button size="sm" type="button" variant="ghost" />}
      >
        <span className="sr-only">
          {t("pages.settings.localization.language")}
        </span>
        {selected?.name}
        <HugeiconsIcon
          aria-hidden="true"
          icon={ArrowDown01Icon}
          strokeWidth={2}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup onValueChange={changeLanguage} value={language}>
          {languages.map(({ code, name }) => (
            <DropdownMenuRadioItem
              closeOnClick
              key={code}
              lang={code}
              value={code}
            >
              {name}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
