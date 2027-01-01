import { useForm, useSelector } from "@tanstack/react-form";
import { createFileRoute, Link } from "@tanstack/react-router";
import type { PropsWithChildren, SubmitEvent } from "react";
import { createContext, use, useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  RecoveryCode,
  useRecoveryGuard,
} from "@/components/auth/recovery-code";
import { requireSignedOut } from "@/components/auth/require-signed-out";
import { AuthLayout } from "@/components/commons/auth/auth-layout";
import {
  PasswordField,
  RecoveryField,
} from "@/components/commons/auth/password-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { useFieldOnChange } from "@/hooks/use-field-on-change";
import { useSettings } from "@/modules/settings/hooks/use-settings";
import {
  passwordSchema,
  usernameSchema,
  usersClient,
} from "@/modules/users/users.client";

const emptyForm = { username: "", recoveryCode: "", password: "", confirm: "" };
type Step = "verify" | "password";

function focusHeading(node: HTMLHeadingElement | null) {
  node?.focus();
}

function useRecoveryForm() {
  const notify = useActionFeedback();
  const [step, setStep] = useState<Step>("verify");
  const [code, setCode] = useState("");
  const [error, setError] = useState<"invalid" | "unavailable" | null>(null);
  const form = useForm({
    defaultValues: emptyForm,
    listeners: { onChange: () => setError(null) },
    validators: {
      onSubmit: ({ value }) => {
        if (step === "verify") {
          if (!value.username.trim()) {
            return {
              fields: { username: "pages.login.usernameRequired" as const },
            };
          }
          if (!usernameSchema.safeParse(value.username).success) {
            return {
              fields: { username: "pages.login.invalidUsername" as const },
            };
          }
          if (!value.recoveryCode.trim()) {
            return {
              fields: {
                recoveryCode: "pages.forgotPassword.codeRequired" as const,
              },
            };
          }
          return;
        }
        if (!passwordSchema.safeParse(value.password).success) {
          return { fields: { password: "pages.setup.shortPassword" as const } };
        }
        if (value.password !== value.confirm) {
          return {
            fields: { confirm: "pages.setup.passwordMismatch" as const },
          };
        }
      },
    },
    onSubmit: async ({ value: values, formApi }) => {
      try {
        if (step === "verify") {
          if (
            await usersClient.VerifyRecoveryCode(
              values.username,
              values.recoveryCode
            )
          ) {
            setStep("password");
          } else {
            setError("invalid");
          }
          return;
        }
        const result = await usersClient.ResetPassword(
          values.username,
          values.recoveryCode,
          values.password
        );
        if (result.status === "reset") {
          formApi.reset();
          setCode(result.recoveryCode);
          notify("passwordRecovered");
        } else if (result.status === "invalidPassword") {
          formApi.setFieldMeta("password", (meta) => ({
            ...meta,
            errorMap: {
              ...meta.errorMap,
              onSubmit: "pages.login.reuseTemporary",
            },
          }));
        } else {
          if (result.status === "invalid") {
            setStep("verify");
            formApi.reset(
              { ...emptyForm, username: values.username },
              { keepDefaultValues: true }
            );
          }
          setError(result.status);
        }
      } catch {
        setError("unavailable");
      }
    },
  });
  const pending = useSelector(form.store, (state) => state.isSubmitting);
  useRecoveryGuard(step === "password" && pending);
  const back = useCallback(() => {
    setStep("verify");
    form.reset(
      { ...emptyForm, username: form.state.values.username },
      { keepDefaultValues: true }
    );
    setError(null);
  }, [form]);
  const submit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (form.state.isSubmitting) {
        return;
      }
      const element = event.currentTarget;
      setError(null);
      await form.handleSubmit();
      if (!form.state.isValid) {
        requestAnimationFrame(() =>
          element
            .querySelector<HTMLInputElement>('input[aria-invalid="true"]')
            ?.focus()
        );
      }
    },
    [form]
  );
  return {
    state: { step, form, error, code, verifying: step === "verify", pending },
    actions: { back, submit },
  };
}
const RecoveryContext = createContext<ReturnType<
  typeof useRecoveryForm
> | null>(null);
function useRecovery() {
  const context = use(RecoveryContext);
  if (!context) {
    throw new Error("Missing ResetForm.Root");
  }
  return context;
}
function Root({ children }: PropsWithChildren) {
  const recovery = useRecoveryForm();
  const {
    state: { code, pending },
    actions: { submit },
  } = recovery;
  const { t } = useTranslation();
  if (code) {
    return (
      <RecoveryCode
        code={code}
        note={t("pages.forgotPassword.saveCode")}
        title={t("pages.forgotPassword.success")}
      />
    );
  }

  return (
    <RecoveryContext value={recovery}>
      <form aria-busy={pending} noValidate onSubmit={submit}>
        <fieldset className="flex min-w-0 flex-col gap-5" disabled={pending}>
          {children}
        </fieldset>
      </form>
    </RecoveryContext>
  );
}
function Progress() {
  const {
    state: { verifying, step, form },
  } = useRecovery();
  const { t } = useTranslation();
  const username = useSelector(form.store, (state) => state.values.username);
  return (
    <div className="grid gap-2">
      <div aria-hidden="true" className="mb-2 flex gap-2">
        <span className="bg-primary h-1 flex-1 rounded-full" />
        <span
          className={
            verifying
              ? "bg-muted h-1 flex-1 rounded-full"
              : "bg-primary h-1 flex-1 rounded-full"
          }
        />
      </div>
      <p className="text-muted-foreground text-sm">
        {t("pages.setup.progress", { step: verifying ? 1 : 2, total: 2 })}
      </p>
      <h2
        className="text-2xl font-semibold tracking-tight outline-none sm:text-3xl"
        key={step}
        ref={focusHeading}
        tabIndex={-1}
      >
        {verifying
          ? t("pages.forgotPassword.verify")
          : t("pages.forgotPassword.title")}
      </h2>
      <p className="text-muted-foreground text-sm leading-relaxed">
        {verifying
          ? t("pages.forgotPassword.description")
          : t("pages.forgotPassword.account", {
              username: username.trim(),
            })}
      </p>
    </div>
  );
}
function Username() {
  const {
    state: { form },
  } = useRecovery();
  const { t } = useTranslation();
  const { onFieldChange } = useFieldOnChange();
  return (
    <form.Field name="username">
      {(field) => {
        const invalid = field.state.meta.isTouched && !field.state.meta.isValid;
        const [issue] = field.state.meta.errors;
        return (
          <Field className="gap-2" data-invalid={invalid}>
            <FieldLabel htmlFor={field.name}>
              {t("components.auth.username")}
            </FieldLabel>
            <Input
              aria-describedby={invalid ? "username-error" : undefined}
              aria-invalid={invalid}
              autoCapitalize="none"
              autoComplete="username"
              className="min-h-12"
              id={field.name}
              name={field.name}
              onBlur={field.handleBlur}
              onChange={onFieldChange(field.handleChange)}
              required
              value={field.state.value}
            />
            <FieldError
              errors={[invalid && issue ? t(issue) : undefined]}
              id="username-error"
            />
          </Field>
        );
      }}
    </form.Field>
  );
}
function Secret({ name }: { name: "recoveryCode" | "password" | "confirm" }) {
  const {
    state: { form },
  } = useRecovery();
  const { t } = useTranslation();
  const { onFieldChange } = useFieldOnChange();
  return (
    <form.Field name={name}>
      {(field) => {
        const invalid = field.state.meta.isTouched && !field.state.meta.isValid;
        const [issue] = field.state.meta.errors;
        const input = {
          name: field.name,
          onChange: onFieldChange(field.handleChange),
          onBlur: field.handleBlur,
          value: field.state.value,
          error: invalid && issue ? t(issue) : undefined,
        };
        if (name === "recoveryCode") {
          return <RecoveryField {...input} />;
        }
        return (
          <PasswordField
            {...input}
            autoComplete="new-password"
            label={t(
              name === "password"
                ? "pages.forgotPassword.newPassword"
                : "pages.setup.confirm"
            )}
          />
        );
      }}
    </form.Field>
  );
}
function StepFields({ step, children }: PropsWithChildren<{ step: Step }>) {
  const { state } = useRecovery();
  return state.step === step ? children : null;
}
function FormError() {
  const {
    state: { error },
  } = useRecovery();
  const { t } = useTranslation();
  return error ? (
    <p className="text-destructive text-sm" role="alert">
      {t(`pages.forgotPassword.${error}`)}
    </p>
  ) : null;
}
function Navigation() {
  const {
    state: { verifying, pending },
    actions: { back },
  } = useRecovery();
  const { t } = useTranslation();
  const action = verifying
    ? "components.auth.continue"
    : "pages.forgotPassword.submit";
  const busy = verifying
    ? "pages.forgotPassword.verifying"
    : "pages.forgotPassword.saving";
  return (
    <>
      <Button className="mt-2 min-h-12" type="submit">
        {t(pending ? busy : action)}
      </Button>
      {verifying && !pending ? (
        <Link
          className={buttonVariants({
            variant: "ghost",
            className: "min-h-12",
          })}
          replace
          to="/login"
        >
          {t("pages.forgotPassword.back")}
        </Link>
      ) : null}
      {verifying ? null : (
        <Button
          className="min-h-12"
          onClick={back}
          type="button"
          variant="ghost"
        >
          {t("pages.setup.back")}
        </Button>
      )}
    </>
  );
}
const ResetForm = {
  Root,
  Progress,
  StepFields,
  Username,
  Secret,
  Error: FormError,
  Navigation,
};
function ForgotPasswordPage() {
  const { settings } = useSettings();
  return (
    <AuthLayout.Root>
      <AuthLayout.Header>
        <AuthLayout.BusinessName name={settings?.businessName} />
        <AuthLayout.LocalDate />
      </AuthLayout.Header>
      <AuthLayout.Content>
        <ResetForm.Root>
          <ResetForm.Progress />
          <ResetForm.StepFields step="verify">
            <ResetForm.Username />
            <ResetForm.Secret name="recoveryCode" />
          </ResetForm.StepFields>
          <ResetForm.StepFields step="password">
            <ResetForm.Secret name="password" />
            <ResetForm.Secret name="confirm" />
          </ResetForm.StepFields>
          <ResetForm.Error />
          <ResetForm.Navigation />
        </ResetForm.Root>
      </AuthLayout.Content>
    </AuthLayout.Root>
  );
}

export const Route = createFileRoute("/forgot-password")({
  beforeLoad: requireSignedOut,
  component: ForgotPasswordPage,
});
