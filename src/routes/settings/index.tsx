import { useField, useForm } from "@tanstack/react-form";
import { createFileRoute } from "@tanstack/react-router";
import type { ChangeEvent } from "react";
import { createContext, memo, use, useCallback, useId, useMemo } from "react";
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
import { SettingsPage } from "@/components/commons/settings/settings-page";
import { Skeleton } from "@/components/ui/skeleton";
import { useSettings } from "@/modules/settings/hooks/use-settings";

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
  const fields = useMemo(
    () => ({ form, isLoading, updateSettings }),
    [form, isLoading, updateSettings]
  );
  return { fields, businessType: settings?.businessType };
}

type GeneralFields = ReturnType<typeof useGeneralForm>["fields"];
type GeneralFieldName = keyof GeneralFields["form"]["state"]["values"];
const GeneralFormContext = createContext<GeneralFields | null>(null);

function useGeneralInput(name: GeneralFieldName) {
  const context = use(GeneralFormContext);
  if (!context) {
    throw new Error("GeneralField requires GeneralFormContext");
  }
  const { form, updateSettings, isLoading } = context;
  const field = useField({ form, name });
  const onChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const { value } = event.currentTarget;
      field.handleChange(value);
      updateSettings({ [name]: value });
    },
    [field, name, updateSettings]
  );
  return {
    isLoading,
    input: { onChange, onBlur: field.handleBlur, value: field.state.value },
  };
}

interface GeneralFieldProps {
  label: string;
  name: GeneralFieldName;
  placeholder: string;
  type?: "text" | "email";
}

const GeneralField = memo(function GeneralInputRow({
  name,
  label,
  placeholder,
  type = "text",
}: GeneralFieldProps) {
  const { input, isLoading } = useGeneralInput(name);
  const id = useId();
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
            name={name}
            {...input}
            placeholder={placeholder}
            type={type}
          />
        )}
      </SettingsRowValue>
    </SettingsRow>
  );
});

function GeneralSettingsPage() {
  const { t } = useTranslation();
  const general = useGeneralForm();
  return (
    <GeneralFormContext value={general.fields}>
      <SettingsPage>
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
              {general.fields.isLoading ? (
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
      </SettingsPage>
    </GeneralFormContext>
  );
}

export const Route = createFileRoute("/settings/")({
  component: GeneralSettingsPage,
});
