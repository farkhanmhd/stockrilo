import { useField, useForm } from "@tanstack/react-form";
import { createFileRoute } from "@tanstack/react-router";
import type { ChangeEvent } from "react";
import { createContext, use, useCallback, useId } from "react";
import { useTranslation } from "react-i18next";
import {
  SettingsGroup,
  SettingsLinkRow,
  SettingsRow,
  SettingsRowInput,
  SettingsRowLabel,
  SettingsRowValue,
  SettingsSection,
  SettingsSectionTitle,
} from "@/components/commons/settings/settings-group";
import { Skeleton } from "@/components/ui/skeleton";
import { useSettings } from "@/hooks/use-settings";

function useGeneralForm() {
  const { settings, isLoading, updateSettings } = useSettings();
  const form = useForm({
    defaultValues: {
      businessName: settings?.businessName ?? "",
      address: settings?.address ?? "",
      phone: settings?.phone ?? "",
      email: settings?.email ?? "",
      receiptFooter: settings?.receiptFooter ?? "",
    },
  });
  return {
    form,
    isLoading,
    updateSettings,
    businessType: settings?.businessType,
  };
}

type GeneralForm = ReturnType<typeof useGeneralForm>;
const GeneralFormContext = createContext<GeneralForm | null>(null);

interface GeneralFieldProps {
  label: string;
  name: keyof GeneralForm["form"]["state"]["values"];
  placeholder: string;
  type?: "text" | "email";
}

function GeneralField({
  name,
  label,
  placeholder,
  type = "text",
}: GeneralFieldProps) {
  const context = use(GeneralFormContext);
  if (!context) {
    throw new Error("GeneralField requires GeneralFormContext");
  }
  const { form, isLoading, updateSettings } = context;
  const field = useField({ form, name });
  const id = useId();
  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const { value } = event.currentTarget;
      field.handleChange(value);
      updateSettings({ [name]: value });
    },
    [field, name, updateSettings]
  );
  return (
    <SettingsRow>
      <SettingsRowLabel htmlFor={id}>{label}</SettingsRowLabel>
      <SettingsRowValue>
        {isLoading ? (
          <Skeleton
            className={name === "receiptFooter" ? "h-5 w-44" : "h-5 w-36"}
          />
        ) : (
          <SettingsRowInput
            id={id}
            name={field.name}
            onBlur={field.handleBlur}
            onChange={handleChange}
            placeholder={placeholder}
            type={type}
            value={field.state.value}
          />
        )}
      </SettingsRowValue>
    </SettingsRow>
  );
}

function GeneralSettingsPage() {
  const { t } = useTranslation();
  const general = useGeneralForm();
  return (
    <GeneralFormContext value={general}>
      <div className="space-y-6">
        <h1 className="text-xl font-semibold">
          {t("layouts.settingsSidebar.general")}
        </h1>
        <SettingsSection>
          <SettingsSectionTitle>
            {t("pages.settings.general.businessInfo")}
          </SettingsSectionTitle>
          <SettingsGroup>
            <GeneralField
              label={t("pages.settings.general.businessName")}
              name="businessName"
              placeholder={t("pages.settings.general.businessNamePlaceholder")}
            />
            <GeneralField
              label={t("pages.settings.general.address")}
              name="address"
              placeholder={t("pages.settings.general.addressPlaceholder")}
            />
            <GeneralField
              label={t("pages.settings.general.phone")}
              name="phone"
              placeholder={t("pages.settings.general.phonePlaceholder")}
            />
            <GeneralField
              label={t("pages.settings.general.email")}
              name="email"
              placeholder={t("pages.settings.general.emailPlaceholder")}
              type="email"
            />
            <SettingsLinkRow
              label={t("pages.settings.general.businessType")}
              to="/settings/business-type"
            >
              {general.isLoading ? (
                <Skeleton className="h-5 w-24" />
              ) : (
                <span>
                  {t(
                    `pages.settings.general.businessTypes.${general.businessType ?? "general"}`
                  )}
                </span>
              )}
            </SettingsLinkRow>
          </SettingsGroup>
        </SettingsSection>
        <SettingsSection>
          <SettingsSectionTitle>
            {t("pages.settings.general.receipt")}
          </SettingsSectionTitle>
          <SettingsGroup>
            <GeneralField
              label={t("pages.settings.general.receiptFooter")}
              name="receiptFooter"
              placeholder={t("pages.settings.general.receiptFooterPlaceholder")}
            />
          </SettingsGroup>
        </SettingsSection>
      </div>
    </GeneralFormContext>
  );
}

export const Route = createFileRoute("/settings/")({
  component: GeneralSettingsPage,
});
