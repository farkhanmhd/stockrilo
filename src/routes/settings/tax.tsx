import { createFileRoute } from "@tanstack/react-router";
import type { PropsWithChildren } from "react";
import { createContext, use } from "react";
import { useTranslation } from "react-i18next";
import { SettingsDropdown } from "@/components/commons/settings/settings-dropdown";
import {
  SettingsGroup,
  SettingsRow,
  SettingsRowInput,
  SettingsRowValue,
} from "@/components/commons/settings/settings-group";
import { SettingsPage } from "@/components/commons/settings/settings-page";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useFieldOnChange } from "@/hooks/use-field-on-change";
import { useTaxSettingsForm } from "@/modules/settings/hooks/use-settings-forms";

const Context = createContext<ReturnType<typeof useTaxSettingsForm> | null>(
  null
);
function Root({ children }: PropsWithChildren) {
  const tax = useTaxSettingsForm();
  return <Context value={tax}>{children}</Context>;
}
function useTax() {
  const tax = use(Context);
  if (!tax) {
    throw new Error("Tax fields require Tax.Root");
  }
  return tax.state;
}
function Enabled() {
  const { form, isLoading } = useTax();
  const { t } = useTranslation();
  return (
    <form.Field name="enabled">
      {(field) => {
        const isInvalid =
          field.state.meta.isTouched && !field.state.meta.isValid;
        return (
          <Field data-invalid={isInvalid}>
            <SettingsRow>
              <FieldLabel
                className="shrink-0 text-sm font-normal"
                htmlFor="tax-enabled"
              >
                {t("pages.settings.tax.enable")}
              </FieldLabel>
              <Switch
                aria-describedby={isInvalid ? "tax-enabled-error" : undefined}
                aria-invalid={isInvalid}
                checked={field.state.value}
                disabled={isLoading}
                id="tax-enabled"
                onBlur={field.handleBlur}
                onCheckedChange={field.handleChange}
              />
            </SettingsRow>
            <FieldError
              className="px-4"
              errors={field.state.meta.errors}
              id="tax-enabled-error"
            />
          </Field>
        );
      }}
    </form.Field>
  );
}
function TaxInput({ name }: { name: "name" | "rate" }) {
  const { form, enabled, isLoading } = useTax();
  const { onFieldChange } = useFieldOnChange();
  const { t } = useTranslation();
  const id = `tax-${name}`;
  return (
    <form.Field name={name}>
      {(field) => {
        const isInvalid =
          field.state.meta.isTouched && !field.state.meta.isValid;
        return (
          <Field data-invalid={isInvalid}>
            <SettingsRow>
              <FieldLabel className="shrink-0 text-sm font-normal" htmlFor={id}>
                {t(`pages.settings.tax.${name}`)}
              </FieldLabel>
              <SettingsRowValue className="flex-col items-end gap-1">
                {isLoading ? (
                  <Skeleton className="h-5 w-36" />
                ) : (
                  <SettingsRowInput
                    aria-describedby={isInvalid ? `${id}-error` : undefined}
                    aria-invalid={isInvalid}
                    className="disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={!enabled}
                    id={id}
                    inputMode={name === "rate" ? "decimal" : undefined}
                    name={field.name}
                    onBlur={field.handleBlur}
                    onChange={onFieldChange(field.handleChange)}
                    placeholder={
                      name === "name"
                        ? t("pages.settings.tax.placeholder")
                        : "11"
                    }
                    value={field.state.value}
                  />
                )}
                <FieldError
                  errors={field.state.meta.errors}
                  id={`${id}-error`}
                />
              </SettingsRowValue>
            </SettingsRow>
          </Field>
        );
      }}
    </form.Field>
  );
}
function Name() {
  return <TaxInput name="name" />;
}
function Rate() {
  return <TaxInput name="rate" />;
}
function Mode() {
  const { form, enabled, isLoading } = useTax();
  const { t } = useTranslation();
  const modes = [
    { value: "inclusive", label: t("pages.settings.tax.inclusive") },
    { value: "exclusive", label: t("pages.settings.tax.exclusive") },
  ];
  return (
    <form.Field name="mode">
      {(field) => {
        const isInvalid =
          field.state.meta.isTouched && !field.state.meta.isValid;
        const mode = isLoading ? undefined : field.state.value;
        return (
          <Field data-invalid={isInvalid}>
            <SettingsDropdown.Root
              id="tax-mode"
              label={t("pages.settings.tax.mode")}
              onValueChange={field.handleChange}
              value={mode}
            >
              <SettingsDropdown.Trigger
                descriptionId={isInvalid ? "tax-mode-error" : undefined}
                disabled={!enabled}
                invalid={isInvalid}
                onBlur={field.handleBlur}
              >
                {modes.find((option) => option.value === mode)?.label}
              </SettingsDropdown.Trigger>
              <SettingsDropdown.Content>
                {modes.map(({ value, label }) => (
                  <SettingsDropdown.Option key={value} value={value}>
                    {label}
                  </SettingsDropdown.Option>
                ))}
              </SettingsDropdown.Content>
            </SettingsDropdown.Root>
            <FieldError
              className="px-4"
              errors={field.state.meta.errors}
              id="tax-mode-error"
            />
          </Field>
        );
      }}
    </form.Field>
  );
}
function SaveError() {
  const { hasError } = useTax();
  const { t } = useTranslation();
  return hasError ? (
    <p className="text-destructive text-sm" role="alert">
      {t("pages.settings.tax.saveError")}
    </p>
  ) : null;
}
const Tax = { Root, Enabled, Name, Rate, Mode, SaveError };
function TaxSettingsPage() {
  const { t } = useTranslation();
  return (
    <Tax.Root>
      <SettingsPage>
        <h1 className="text-xl font-semibold">
          {t("layouts.settingsSidebar.tax")}
        </h1>
        <SettingsGroup>
          <Tax.Enabled />
          <Tax.Name />
          <Tax.Rate />
          <Tax.Mode />
        </SettingsGroup>
        <Tax.SaveError />
      </SettingsPage>
    </Tax.Root>
  );
}
export const Route = createFileRoute("/settings/tax")({
  component: TaxSettingsPage,
});
