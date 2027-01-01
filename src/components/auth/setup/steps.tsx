import {
  LanguagesIcon,
  MoneyIcon,
  ReceiptIcon,
  Store01Icon,
  TaxesIcon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { PasswordField } from "@/components/commons/auth/password-field";
import { PinPad } from "@/components/commons/auth/pin-pad";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFieldOnChange } from "@/hooks/use-field-on-change";
import { resources } from "@/i18n/catalogs";
import { currencyOptions } from "@/lib/localization";

import { settingsPatch } from "./model";
import { useSetup } from "./provider";

interface FieldProps {
  label: string;
  name:
    | "fullName"
    | "username"
    | "businessName"
    | "address"
    | "phone"
    | "receiptFooter"
    | "taxName"
    | "taxRate";
  type?: string;
}
function SetupInput({ name, label, type = "text" }: FieldProps) {
  const { t } = useTranslation();
  const {
    state: { form },
  } = useSetup();
  const { onFieldChange } = useFieldOnChange();
  const errorId = useId();
  const required =
    name === "fullName" ||
    name === "username" ||
    name === "businessName" ||
    name === "taxRate";
  return (
    <form.Field name={name}>
      {(field) => {
        const invalid = field.state.meta.isTouched && !field.state.meta.isValid;
        const [issue] = field.state.meta.errors;
        return (
          <Field className="gap-2" data-invalid={invalid}>
            <FieldLabel htmlFor={name}>{label}</FieldLabel>
            <Input
              aria-describedby={invalid ? errorId : undefined}
              aria-invalid={invalid}
              autoCapitalize={name === "username" ? "none" : undefined}
              autoComplete={name === "username" ? "username" : "off"}
              className="min-h-12"
              id={name}
              inputMode={name === "taxRate" ? "decimal" : undefined}
              name={field.name}
              onBlur={field.handleBlur}
              onChange={onFieldChange(field.handleChange)}
              required={required}
              type={type}
              value={field.state.value}
            />
            <FieldError
              errors={[
                invalid && issue ? t(`pages.setup.${issue}`) : undefined,
              ]}
              id={errorId}
            />
          </Field>
        );
      }}
    </form.Field>
  );
}
function SetupPassword({ name }: { name: "password" | "confirm" }) {
  const {
    state: { form },
  } = useSetup();
  const { t } = useTranslation();
  const { onFieldChange } = useFieldOnChange();
  return (
    <form.Field name={name}>
      {(field) => {
        const invalid = field.state.meta.isTouched && !field.state.meta.isValid;
        const [issue] = field.state.meta.errors;
        return (
          <PasswordField
            autoComplete="new-password"
            error={invalid && issue ? t(`pages.setup.${issue}`) : undefined}
            label={t(`pages.setup.${name}`)}
            name={field.name}
            onBlur={field.handleBlur}
            onChange={onFieldChange(field.handleChange)}
            value={field.state.value}
          />
        );
      }}
    </form.Field>
  );
}
function OwnerStep() {
  const { t } = useTranslation();
  return (
    <>
      <SetupInput label={t("pages.setup.fullName")} name="fullName" />
      <SetupInput label={t("components.auth.username")} name="username" />
      <SetupPassword name="password" />
      <SetupPassword name="confirm" />
    </>
  );
}
function PinStep() {
  const {
    state: { form, error },
    actions,
  } = useSetup();
  const { t } = useTranslation();
  return (
    <form.Field name="pin">
      {(field) => (
        <PinPad.Root
          initialError={
            error === "pinMismatch" ? t("pages.setup.pinMismatch") : undefined
          }
          key={field.state.value ? "confirm" : "choose"}
          onSubmit={actions.enterPin}
        >
          <PinPad.Legend>
            {field.state.value
              ? t("pages.setup.confirmPin")
              : t("pages.setup.choosePin")}
          </PinPad.Legend>
          <PinPad.Indicators />
          <PinPad.Keys />
          <PinPad.Error />
          <PinPad.Continue />
        </PinPad.Root>
      )}
    </form.Field>
  );
}
const languages = Object.keys(resources).map((value) => ({
  value,
  lang: value,
  label: new Intl.DisplayNames(value, { type: "language" }).of(value) ?? value,
}));
function LocalizationStep() {
  const { t, i18n } = useTranslation();
  return (
    <>
      <Choice
        items={currencyOptions(i18n.language)}
        label={t("pages.settings.localization.currency")}
        name="currency"
      />
      <Choice
        items={languages}
        label={t("pages.settings.localization.language")}
        name="language"
      />
    </>
  );
}
function BusinessStep() {
  const { t } = useTranslation();
  return (
    <>
      <SetupInput
        label={t("pages.settings.general.businessName")}
        name="businessName"
      />
      <SetupInput label={t("pages.settings.general.address")} name="address" />
      <SetupInput
        label={t("pages.settings.general.phone")}
        name="phone"
        type="tel"
      />
      <SetupInput
        label={t("pages.settings.general.receiptFooter")}
        name="receiptFooter"
      />
    </>
  );
}
const choiceIcons = {
  currency: MoneyIcon,
  language: LanguagesIcon,
  taxEnabled: TaxesIcon,
  taxInclusive: ReceiptIcon,
};
interface ChoiceProps {
  items: { label: string; value: string; lang?: string }[];
  label: string;
  name: keyof typeof choiceIcons;
}
function Choice({ name, label, items }: ChoiceProps) {
  const {
    state: { form },
    meta,
  } = useSetup();
  const { onSelectChange } = useFieldOnChange();
  return (
    <form.Field name={name}>
      {(field) => {
        const invalid = field.state.meta.isTouched && !field.state.meta.isValid;
        return (
          <Field className="gap-2" data-invalid={invalid}>
            <FieldLabel htmlFor={name}>{label}</FieldLabel>
            <Select
              disabled={meta.pending}
              items={items}
              name={name}
              onValueChange={onSelectChange<string>(field.handleChange)}
              value={field.state.value}
            >
              <SelectTrigger
                aria-describedby={invalid ? `${name}-error` : undefined}
                aria-invalid={invalid}
                className="group border-border bg-card hover:border-primary/50 data-popup-open:border-primary data-popup-open:bg-primary/5 min-h-16 w-full gap-3 rounded-2xl px-3 data-[size=default]:h-auto"
                id={name}
                onBlur={field.handleBlur}
              >
                <span
                  aria-hidden="true"
                  className="bg-primary/10 text-primary group-data-popup-open:bg-primary group-data-popup-open:text-primary-foreground grid size-10 shrink-0 place-items-center rounded-xl"
                >
                  <HugeiconsIcon
                    className="size-5"
                    icon={choiceIcons[name]}
                    strokeWidth={2}
                  />
                </span>
                <SelectValue className="min-w-0 wrap-anywhere whitespace-normal" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {items.map(({ label: option, value, lang }) => (
                    <SelectItem
                      className="data-selected:bg-primary/10 min-h-11 [&>span]:whitespace-normal"
                      key={value}
                      lang={lang}
                      value={value}
                    >
                      {option}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <FieldError errors={field.state.meta.errors} id={`${name}-error`} />
          </Field>
        );
      }}
    </form.Field>
  );
}
function SetupSummary() {
  const {
    state: { values },
  } = useSetup();
  const { t, i18n } = useTranslation();
  const settings = settingsPatch(values);
  const language = languages.find((item) => item.value === values.language);
  let tax = t("pages.setup.noTax");
  let mode = "";
  if (settings.taxEnabled) {
    const rate = new Intl.NumberFormat(i18n.language, {
      style: "percent",
      maximumFractionDigits: 2,
    }).format(settings.taxRate / 100);
    tax = [settings.taxName, rate].filter(Boolean).join(" ");
    mode = settings.taxInclusive
      ? t("pages.settings.tax.inclusive")
      : t("pages.settings.tax.exclusive");
  }
  const sections = [
    {
      icon: UserIcon,
      title: "pages.setup.ownerAccount",
      value: values.fullName.trim(),
      detail: values.username.trim(),
    },
    {
      icon: LanguagesIcon,
      title: "pages.settings.localization.region",
      value: language?.label ?? values.language,
      detail: settings.currency,
    },
    {
      icon: TaxesIcon,
      title: "pages.setup.tax",
      value: tax,
      detail: mode,
    },
  ] as const;
  return (
    <div className="grid gap-2 wrap-anywhere">
      <section className="bg-primary/5 flex items-start gap-4 rounded-2xl p-5">
        <span className="bg-primary text-primary-foreground grid size-12 shrink-0 place-items-center rounded-xl">
          <HugeiconsIcon aria-hidden="true" icon={Store01Icon} />
        </span>
        <div className="grid min-w-0 flex-1 gap-1 text-sm">
          <h3 className="text-xl font-semibold tracking-tight">
            {settings.businessName}
          </h3>
          {settings.address ? <p>{settings.address}</p> : null}
          {settings.phone ? <p>{settings.phone}</p> : null}
          {settings.receiptFooter ? (
            <div className="mt-2 border-t pt-3">
              <p className="text-muted-foreground mb-1">
                {t("pages.settings.general.receiptFooter")}
              </p>
              <p className="whitespace-pre-wrap">{settings.receiptFooter}</p>
            </div>
          ) : null}
        </div>
      </section>
      <div className="divide-y">
        {sections.map(({ icon, title, value, detail }) => (
          <section className="flex items-start gap-4 py-4" key={title}>
            <span className="bg-muted text-primary grid size-10 shrink-0 place-items-center rounded-xl">
              <HugeiconsIcon
                aria-hidden="true"
                className="size-5"
                icon={icon}
              />
            </span>
            <div className="min-w-0">
              <h3 className="text-muted-foreground mb-1 text-sm">{t(title)}</h3>
              <p className="font-medium">{value}</p>
              {detail ? (
                <p className="text-muted-foreground text-sm">{detail}</p>
              ) : null}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
function TaxStep() {
  const { t } = useTranslation();
  const { state } = useSetup();
  return (
    <>
      <Choice
        items={[
          { value: "yes", label: t("pages.setup.charge") },
          { value: "no", label: t("pages.setup.noTax") },
        ]}
        label={t("pages.setup.tax")}
        name="taxEnabled"
      />
      {state.values.taxEnabled === "yes" ? (
        <>
          <SetupInput label={t("pages.settings.tax.name")} name="taxName" />
          <SetupInput label={t("pages.settings.tax.rate")} name="taxRate" />
          <Choice
            items={[
              { value: "inclusive", label: t("pages.settings.tax.inclusive") },
              { value: "exclusive", label: t("pages.settings.tax.exclusive") },
            ]}
            label={t("pages.settings.tax.mode")}
            name="taxInclusive"
          />
        </>
      ) : null}
    </>
  );
}
export const screens = {
  owner: OwnerStep,
  pin: PinStep,
  localization: LocalizationStep,
  business: BusinessStep,
  tax: TaxStep,
  summary: SetupSummary,
};
