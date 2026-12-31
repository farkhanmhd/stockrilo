import { createFileRoute } from "@tanstack/react-router";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { SettingsChoice } from "@/components/commons/settings/settings-choice";
import { SettingsDetailHeader } from "@/components/commons/settings/settings-detail-header";
import { SettingsDetailContent } from "@/components/commons/settings/settings-page";

import { Skeleton } from "@/components/ui/skeleton";
import { useSettings } from "@/modules/settings/hooks/use-settings";
import { BUSINESS_TYPES } from "@/modules/settings/settings.client";

function BusinessTypeSettingsPage() {
  const { t } = useTranslation();
  const { settings, isLoading, updateSettings } = useSettings();

  const handleSelect = useCallback(
    (value: string) => {
      const businessType = BUSINESS_TYPES.find((type) => type === value);
      if (businessType) {
        updateSettings({ businessType });
      }
    },
    [updateSettings]
  );

  return (
    <>
      <SettingsDetailHeader
        backLabel={t("layouts.settingsSidebar.general")}
        title={t("pages.settings.general.businessType")}
        to="/settings"
      />
      <SettingsDetailContent>
        <SettingsChoice.Group
          onSelect={handleSelect}
          value={settings?.businessType}
        >
          {BUSINESS_TYPES.map((type) => (
            <SettingsChoice.Option
              className="hover:bg-accent/50 transition-colors"
              key={type}
              value={type}
            >
              <span className="text-sm font-medium">
                {t(`pages.settings.general.businessTypes.${type}`)}
              </span>
              {isLoading ? <Skeleton className="size-4 rounded-full" /> : null}
            </SettingsChoice.Option>
          ))}
        </SettingsChoice.Group>
      </SettingsDetailContent>
    </>
  );
}

export const Route = createFileRoute("/settings/business-type")({
  component: BusinessTypeSettingsPage,
});
