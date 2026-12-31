import {
  LanguagesIcon,
  MoneyIcon,
  ReceiptIcon,
  Store01Icon,
  TaxesIcon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ChangeEvent } from "react";
import { useCallback, useId } from "react";
import { useTranslation } from "react-i18next";
import { PasswordField } from "@/components/commons/auth/password-field";
import { PinPad } from "@/components/commons/auth/pin-pad";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { resources } from "@/i18n/catalogs";
import { currencyOptions } from "@/lib/localization";
import type { Draft } from "./model";
import { settingsPatch } from "./model";
import { useSetup } from "./provider";

function useInput(name: keyof Draft) {
  const { state, actions } = useSetup();
  const onChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      actions.change(name, event.currentTarget.value);
    },
    [actions.change, name]
  );
  return { name, value: state.values[name], onChange };
}
interface FieldProps {
  label: string;
  name: keyof Draft;
}
function Field({ name, label, type = "text" }: FieldProps & { type?: string }) {
  const input = useInput(name);
  const { t } = useTranslation();
  const { state } = useSetup();
  const errorId = useId();
  const required =
    name === "fullName" ||
    name === "username" ||
    name === "businessName" ||
    name === "taxRate";
  const issue = required ? state.errors?.[name] : undefined;
  return (
    <div className="grid gap-2">
      <Label htmlFor={name}>{label}</Label>
      <Input
        {...input}
        aria-describedby={issue ? errorId : undefined}
        aria-invalid={Boolean(issue)}
        autoCapitalize={name === "username" ? "none" : undefined}
        autoComplete={name === "username" ? "username" : "off"}
        className="min-h-12"
        id={name}
        inputMode={name === "taxRate" ? "decimal" : undefined}
        required={required}
        type={type}
      />
      {issue ? (
        <p className="text-destructive text-sm" id={errorId} role="alert">
          {t(`pages.setup.${issue}`)}
        </p>
      ) : null}
    </div>
  );
}
function OwnerStep() {
  const { t } = useTranslation();
  const {
    state: { errors },
  } = useSetup();
  const password = useInput("password");
  const confirm = useInput("confirm");
  return (
    <>
      <Field label={t("pages.setup.fullName")} name="fullName" />
      <Field label={t("components.auth.username")} name="username" />
      <PasswordField
        {...password}
        autoComplete="new-password"
        error={
          errors?.password ? t(`pages.setup.${errors.password}`) : undefined
        }
        label={t("pages.setup.password")}
      />
      <PasswordField
        {...confirm}
        autoComplete="new-password"
        error={errors?.confirm ? t(`pages.setup.${errors.confirm}`) : undefined}
        label={t("pages.setup.confirm")}
      />
    </>
  );
}
function PinStep() {
  const { state, actions } = useSetup();
  const { t } = useTranslation();
  return (
    <PinPad.Root
      initialError={
        state.error === "pinMismatch" ? t("pages.setup.pinMismatch") : undefined
      }
      key={state.values.pin ? "confirm" : "choose"}
      onSubmit={actions.enterPin}
    >
      <PinPad.Legend>
        {state.values.pin
          ? t("pages.setup.confirmPin")
          : t("pages.setup.choosePin")}
      </PinPad.Legend>
      <PinPad.Indicators />
      <PinPad.Keys />
      <PinPad.Error />
      <PinPad.Continue />
    </PinPad.Root>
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
      <Field
        label={t("pages.settings.general.businessName")}
        name="businessName"
      />
      <Field label={t("pages.settings.general.address")} name="address" />
      <Field
        label={t("pages.settings.general.phone")}
        name="phone"
        type="tel"
      />
      <Field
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
  const { state, actions, meta } = useSetup();
  const onValueChange = useCallback(
    (value: string | null) => {
      if (value !== null) {
        actions.change(name, value);
      }
    },
    [actions.change, name]
  );
  return (
    <div className="grid min-w-0 gap-2">
      <Label htmlFor={name}>{label}</Label>
      <Select
        disabled={meta.pending}
        items={items}
        name={name}
        onValueChange={onValueChange}
        value={state.values[name]}
      >
        <SelectTrigger
          className="group border-border bg-card hover:border-primary/50 data-popup-open:border-primary data-popup-open:bg-primary/5 min-h-16 w-full gap-3 rounded-2xl px-3 data-[size=default]:h-auto"
          id={name}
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
    </div>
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
          <Field label={t("pages.settings.tax.name")} name="taxName" />
          <Field label={t("pages.settings.tax.rate")} name="taxRate" />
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
