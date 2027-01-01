import { createFileRoute } from "@tanstack/react-router";
import type { PropsWithChildren } from "react";
import { createContext, use } from "react";
import { useTranslation } from "react-i18next";
import {
  SettingsGroup,
  SettingsLinkRow,
  SettingsRow,
  SettingsRowInput,
  SettingsRowValue,
  SettingsSection,
  SettingsSectionTitle,
} from "@/components/commons/settings/settings-group";
import { SettingsPage } from "@/components/commons/settings/settings-page";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { useFieldOnChange } from "@/hooks/use-field-on-change";
import { useGeneralSettingsForm } from "@/modules/settings/hooks/use-settings-forms";

type GeneralForm = ReturnType<typeof useGeneralSettingsForm>;
const Context = createContext<GeneralForm | null>(null);

function Root({ children }: PropsWithChildren) {
  const general = useGeneralSettingsForm();
  return <Context value={general}>{children}</Context>;
}
function useGeneral() {
  const general = use(Context);
  if (!general) {
    throw new Error("General fields require General.Root");
  }
  return general;
}

function TextField({
  name,
}: {
  name: keyof GeneralForm["state"]["form"]["state"]["values"];
}) {
  const {
    state: { form, isLoading },
    actions: { updateSettings },
  } = useGeneral();
  const { onFieldChange } = useFieldOnChange();
  const { t } = useTranslation();
  return (
    <form.Field
      listeners={{
        onChange: ({ value }) => {
          if (name !== "businessName" || value.trim()) {
            updateSettings({ [name]: value });
          }
        },
      }}
      name={name}
      validators={{
        onChange: ({ value }) =>
          name === "businessName" && !value.trim()
            ? t("pages.setup.missingBusiness")
            : undefined,
      }}
    >
      {(field) => {
        const isInvalid =
          field.state.meta.isTouched && !field.state.meta.isValid;
        return (
          <Field data-invalid={isInvalid}>
            <SettingsRow>
              <FieldLabel
                className="shrink-0 text-sm font-normal"
                htmlFor={name}
              >
                {t(`pages.settings.general.${name}`)}
              </FieldLabel>
              <SettingsRowValue className="flex-col items-end gap-1">
                {isLoading ? (
                  <Skeleton
                    className={
                      name === "receiptFooter" ? "h-5 w-44" : "h-5 w-36"
                    }
                  />
                ) : (
                  <SettingsRowInput
                    aria-describedby={isInvalid ? `${name}-error` : undefined}
                    aria-invalid={isInvalid}
                    id={name}
                    name={field.name}
                    onBlur={field.handleBlur}
                    onChange={onFieldChange(field.handleChange)}
                    placeholder={t(`pages.settings.general.${name}Placeholder`)}
                    type={name === "email" ? "email" : "text"}
                    value={field.state.value}
                  />
                )}
                <FieldError
                  errors={field.state.meta.errors}
                  id={`${name}-error`}
                />
              </SettingsRowValue>
            </SettingsRow>
          </Field>
        );
      }}
    </form.Field>
  );
}

function BusinessName() {
  return <TextField name="businessName" />;
}
function Address() {
  return <TextField name="address" />;
}
function Phone() {
  return <TextField name="phone" />;
}
function Email() {
  return <TextField name="email" />;
}
function ReceiptFooter() {
  return <TextField name="receiptFooter" />;
}
function BusinessType() {
  const {
    state: { businessType, isLoading },
  } = useGeneral();
  const { t } = useTranslation();
  return (
    <SettingsLinkRow
      label={t("pages.settings.general.businessType")}
      to="/settings/business-type"
    >
      {isLoading ? (
        <Skeleton className="h-5 w-24" />
      ) : (
        <span>
          {t(
            `pages.settings.general.businessTypes.${businessType ?? "general"}`
          )}
        </span>
      )}
    </SettingsLinkRow>
  );
}
const General = {
  Root,
  BusinessName,
  Address,
  Phone,
  Email,
  ReceiptFooter,
  BusinessType,
};

function GeneralSettingsPage() {
  const { t } = useTranslation();
  return (
    <General.Root>
      <SettingsPage>
        <h1 className="text-xl font-semibold">
          {t("layouts.settingsSidebar.general")}
        </h1>
        <SettingsSection>
          <SettingsSectionTitle>
            {t("pages.settings.general.businessInfo")}
          </SettingsSectionTitle>
          <SettingsGroup>
            <General.BusinessName />
            <General.Address />
            <General.Phone />
            <General.Email />
            <General.BusinessType />
          </SettingsGroup>
        </SettingsSection>
        <SettingsSection>
          <SettingsSectionTitle>
            {t("pages.settings.general.receipt")}
          </SettingsSectionTitle>
          <SettingsGroup>
            <General.ReceiptFooter />
          </SettingsGroup>
        </SettingsSection>
      </SettingsPage>
    </General.Root>
  );
}

export const Route = createFileRoute("/settings/")({
  component: GeneralSettingsPage,
});
